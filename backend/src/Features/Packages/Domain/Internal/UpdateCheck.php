<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Packages\Domain\Model\InstalledPackage;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\RepositorySource;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Model\UpdateCandidate;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;
use Kcms\Features\Packages\Domain\Ports\AllSourcesFailure;
use Kcms\Features\Packages\Domain\Ports\FetchFailure;
use Kcms\Features\Packages\Domain\Ports\RepositoryClient;
use Kcms\Features\Packages\Domain\Ports\SourceStore;
use Kcms\Features\Packages\Domain\Ports\SupersedeUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\UpdatesOfPackageFailure;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;
use Psr\Log\LoggerInterface;
use Random\RandomException;

/**
 * The update check (ADR 015, ADR 016): reads the signed index of every
 * source, verifies it before anything of it is used, stores the accepted
 * sequence and key version, and records an update for the newest version
 * of each installed package that its bound source offers and that runs on
 * this PHP version, or for the newest one if none does. Versions equal to
 * or lower than the installed one are never offered (ADR 017).
 *
 * The core is bound to the official source and is updated only outside
 * the development release.
 */
final readonly class UpdateCheck
{
    public const string CORE_PACKAGE_ID = 'kcms-core';

    public const string INDEX_FILE = 'index.json';

    public const string SIGNATURE_FILE = 'index.json.sig';

    private const int MAX_INDEX_BYTES = 4 * 1024 * 1024;

    private const int MAX_SIGNATURE_BYTES = 16 * 1024;

    public function __construct(
        private SourceStore $sources,
        private UpdateStore $updates,
        private RepositoryClient $repository,
        private ActiveInstallation $installation,
        private Clock $clock,
        private LoggerInterface $logger,
        private SignedIndexVerifier $verifier = new SignedIndexVerifier(),
        private UpdateSelection $selection = new UpdateSelection(),
        private PhpRequirement $php = new PhpRequirement(),
    ) {}

    /**
     * @return CheckUpdatesFailure|list<PackageUpdate> the updates recorded by this check
     */
    #[\NoDiscard]
    public function run(): array|CheckUpdatesFailure
    {
        $sources = $this->sources->all();
        if ($sources instanceof AllSourcesFailure) {
            return CheckUpdatesFailure::SourcesUnavailable;
        }

        $found = [];
        foreach ($sources as $source) {
            $candidates = $this->check($source);
            if ($candidates instanceof CheckUpdatesFailure) {
                return $candidates;
            }
            foreach ($candidates as $candidate) {
                $existing = $this->updatesOf($candidate->entry->id);
                if ($existing instanceof CheckUpdatesFailure) {
                    return $existing;
                }
                if (!self::isNew($candidate, $existing)) {
                    continue;
                }
                $superseded = $this->supersedePending($existing);
                if ($superseded instanceof CheckUpdatesFailure) {
                    return $superseded;
                }
                if (!$superseded) {
                    continue;
                }
                $update = $this->record($candidate, $existing);
                if ($update instanceof CheckUpdatesFailure) {
                    return $update;
                }
                $found[] = $update;
            }
        }

        return $found;
    }

    /**
     * Reads and verifies the index of the source and records the outcome.
     * A rejected or unreachable index yields no candidates.
     *
     * @return CheckUpdatesFailure|list<UpdateCandidate> the selected candidate of each package
     */
    #[\NoDiscard]
    private function check(RepositorySource $source): array|CheckUpdatesFailure
    {
        $now = $this->clock->now();

        $indexUrl = $source->fileUrl(self::INDEX_FILE);
        $index = $this->repository->fetch($indexUrl, self::MAX_INDEX_BYTES);
        if ($index instanceof FetchFailure) {
            return $this->unreachable($source, $now, $index, $indexUrl, self::MAX_INDEX_BYTES);
        }
        $envelopeUrl = $source->fileUrl(self::SIGNATURE_FILE);
        $envelope = $this->repository->fetch($envelopeUrl, self::MAX_SIGNATURE_BYTES);
        if ($envelope instanceof FetchFailure) {
            return $this->unreachable($source, $now, $envelope, $envelopeUrl, self::MAX_SIGNATURE_BYTES);
        }

        $verified = $this->verifier->verify($index, $envelope, $source->trust, $source->repository, $now);
        if ($verified instanceof VerifyIndexFailure) {
            $this->logger->warning('Repository index rejected', ['source' => $source->id, 'failure' => $verified]);

            return $this->recordCheck($source->id, $source->trust, $now, ErrorText::ofIndex($verified)) ?? [];
        }
        $failure = $this->recordCheck($source->id, $verified->trust, $now, null);
        if (null !== $failure) {
            return $failure;
        }

        return $this->selection->newest($this->selection->candidates($verified, $this->installed($source), $source->id, $source->official), $this->php);
    }

    /**
     * @return CheckUpdatesFailure|list<UpdateCandidate> no candidates once the outcome is recorded
     */
    #[\NoDiscard]
    private function unreachable(RepositorySource $source, \DateTimeImmutable $now, FetchFailure $failure, string $url, int $maxBytes): array|CheckUpdatesFailure
    {
        $this->logger->warning('Repository index not fetched', ['source' => $source->id, 'url' => $url, 'failure' => $failure]);

        return $this->recordCheck($source->id, $source->trust, $now, ErrorText::ofFetch($failure, $url, $maxBytes)) ?? [];
    }

    #[\NoDiscard]
    private function recordCheck(string $sourceId, SourceTrust $trust, \DateTimeImmutable $now, ?string $error): ?CheckUpdatesFailure
    {
        return null === $this->sources->recordCheck($sourceId, $trust, $now, $error) ? null : CheckUpdatesFailure::CheckNotRecorded;
    }

    /**
     * @return list<InstalledPackage>
     */
    private function installed(RepositorySource $source): array
    {
        $installed = [];
        if ($source->official && !$this->installation->isDevelopmentRelease()) {
            $installed[] = new InstalledPackage(self::CORE_PACKAGE_ID, PackageType::Core, $this->installation->activeRelease()[1], $source->id);
        }

        return $installed;
    }

    /**
     * Whether the candidate may be recorded: its version is not known
     * already, unless that update was superseded, and no other update of
     * the package is under way. Pending updates to other versions give way
     * to it.
     *
     * @param list<PackageUpdate> $existing
     */
    private static function isNew(UpdateCandidate $candidate, array $existing): bool
    {
        foreach ($existing as $update) {
            if ($update->toVersion() === $candidate->entry->version && UpdateStatus::Superseded !== $update->status) {
                return false;
            }
            if ($update->status->isOpen() && UpdateStatus::Pending !== $update->status) {
                return false;
            }
        }

        return true;
    }

    /**
     * Makes way for another version.
     *
     * @param list<PackageUpdate> $existing
     *
     * @return bool|CheckUpdatesFailure false if an administrator requested an update meanwhile, which comes first
     */
    #[\NoDiscard]
    private function supersedePending(array $existing): bool|CheckUpdatesFailure
    {
        foreach ($existing as $update) {
            if (UpdateStatus::Pending !== $update->status) {
                continue;
            }
            $superseded = $this->updates->supersede($update->id, $this->clock->now());
            if ($superseded instanceof SupersedeUpdateFailure) {
                $this->logger->error('Update not saved', ['package' => $update->packageId(), 'failure' => $superseded]);

                return CheckUpdatesFailure::UpdatesUnavailable;
            }
            if (!$superseded) {
                return false;
            }
        }

        return true;
    }

    /**
     * Records the candidate as a pending update. The update of a version
     * that was superseded before is reopened: each version has one update.
     *
     * @param list<PackageUpdate> $existing
     */
    #[\NoDiscard]
    private function record(UpdateCandidate $candidate, array $existing): CheckUpdatesFailure|PackageUpdate
    {
        $now = $this->clock->now();
        $superseded = null;
        foreach ($existing as $update) {
            if ($update->toVersion() === $candidate->entry->version) {
                $superseded = $update;
            }
        }

        if (null === $superseded) {
            $id = self::newId();
            if (null === $id) {
                $this->logger->error('Update not recorded', ['failure' => CheckUpdatesFailure::RandomnessFailed, 'package' => $candidate->entry->id]);

                return CheckUpdatesFailure::RandomnessFailed;
            }
            $update = PackageUpdate::found($id, $candidate, $now);
        } else {
            $update = $superseded->reopened($candidate, $now);
        }
        $failure = $this->save($update, $now);
        if (null !== $failure) {
            return $failure;
        }
        $this->logger->info('Update found', ['package' => $update->packageId(), 'from' => $update->fromVersion, 'to' => $update->toVersion()]);

        return $update;
    }

    /**
     * @return CheckUpdatesFailure|list<PackageUpdate>
     */
    #[\NoDiscard]
    private function updatesOf(string $packageId): array|CheckUpdatesFailure
    {
        $updates = $this->updates->ofPackage($packageId);
        if ($updates instanceof UpdatesOfPackageFailure) {
            $this->logger->error('Updates not read', ['package' => $packageId, 'failure' => $updates]);

            return CheckUpdatesFailure::UpdatesUnavailable;
        }

        return $updates;
    }

    #[\NoDiscard]
    private function save(PackageUpdate $update, \DateTimeImmutable $now): ?CheckUpdatesFailure
    {
        $failure = $this->updates->save($update, $now);
        if (null !== $failure) {
            $this->logger->error('Update not saved', ['package' => $update->packageId(), 'failure' => $failure]);

            return CheckUpdatesFailure::UpdatesUnavailable;
        }

        return null;
    }

    private static function newId(): ?string
    {
        try {
            $bytes = random_bytes(16);
        } catch (RandomException) {
            return null;
        }
        $bytes[6] = chr((ord($bytes[6]) & 0x0F) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3F) | 0x80);

        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }
}
