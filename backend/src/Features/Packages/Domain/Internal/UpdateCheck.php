<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Packages\Domain\Model\IndexRejected;
use Kcms\Features\Packages\Domain\Model\InstalledPackage;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\RepositorySource;
use Kcms\Features\Packages\Domain\Model\UpdateCandidate;
use Kcms\Features\Packages\Domain\Model\UpdateRejected;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;
use Kcms\Features\Packages\Domain\Ports\PluginRegistry;
use Kcms\Features\Packages\Domain\Ports\RepositoryClient;
use Kcms\Features\Packages\Domain\Ports\SourceStore;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;
use Psr\Log\LoggerInterface;

/**
 * The update check (ADR 015, ADR 016): reads the signed index of every
 * source, verifies it before anything of it is used, stores the accepted
 * sequence and key version, and records an update for the newest version
 * of each installed package that its bound source offers. Versions equal
 * to or lower than the installed one are never offered (ADR 017).
 *
 * The core is bound to the official source and is updated only outside
 * the development release. Plugins installed from a source are bound to
 * it; linked plugins have no source and are never updated.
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
        private PluginRegistry $registry,
        private ActiveInstallation $installation,
        private Clock $clock,
        private LoggerInterface $logger,
        private SignedIndexVerifier $verifier = new SignedIndexVerifier(),
        private UpdateSelection $selection = new UpdateSelection(),
    ) {}

    /**
     * @return list<PackageUpdate> the updates recorded by this check
     */
    public function run(): array
    {
        $found = [];
        foreach ($this->sources->all() as $source) {
            foreach ($this->check($source) as $candidate) {
                $update = $this->record($candidate);
                if (null !== $update) {
                    $found[] = $update;
                }
            }
        }

        return $found;
    }

    /**
     * @return list<UpdateCandidate> the newest candidate of each package
     */
    private function check(RepositorySource $source): array
    {
        $now = $this->clock->now();

        try {
            $index = $this->verifier->verify(
                $this->repository->fetch($source->fileUrl(self::INDEX_FILE), self::MAX_INDEX_BYTES),
                $this->repository->fetch($source->fileUrl(self::SIGNATURE_FILE), self::MAX_SIGNATURE_BYTES),
                $source->trust,
                $source->repository,
                $now,
            );
        } catch (IndexRejected|UpdateRejected $rejected) {
            $this->logger->warning('Repository index rejected', [
                'source' => $source->id,
                'reason' => $rejected instanceof IndexRejected ? $rejected->reason->value : 'unreachable',
                'detail' => $rejected->getMessage(),
            ]);
            $this->sources->recordCheck($source->id, $source->trust, $now, $rejected->getMessage());

            return [];
        }
        $this->sources->recordCheck($source->id, $index->trust, $now, null);

        $newest = [];
        foreach ($this->selection->candidates($index, $this->installed($source), $source->id, $source->official) as $candidate) {
            // Candidates come sorted by version, so the last one of a package wins.
            $newest[$candidate->entry->id] = $candidate;
        }

        return array_values($newest);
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
        foreach ($this->registry->all() as $plugin) {
            if (null !== $plugin->sourceId) {
                $installed[] = new InstalledPackage($plugin->id, PackageType::Plugin, $plugin->version, $plugin->sourceId);
            }
        }

        return $installed;
    }

    /**
     * Records the update unless the version is known already or another
     * update of the package is under way. Pending updates to older
     * versions give way to it.
     */
    private function record(UpdateCandidate $candidate): ?PackageUpdate
    {
        $now = $this->clock->now();
        $existing = $this->updates->ofPackage($candidate->entry->id);
        foreach ($existing as $update) {
            if ($update->toVersion() === $candidate->entry->version) {
                return null;
            }
            if ($update->status->isOpen() && UpdateStatus::Pending !== $update->status) {
                return null;
            }
        }
        foreach ($existing as $update) {
            if (UpdateStatus::Pending === $update->status) {
                $this->updates->save($update->withStatus(UpdateStatus::Superseded), $now);
            }
        }

        $update = PackageUpdate::found(self::newId(), $candidate, $now);
        $this->updates->save($update, $now);
        $this->logger->info('Update found', ['package' => $update->packageId(), 'from' => $update->fromVersion, 'to' => $update->toVersion()]);

        return $update;
    }

    private static function newId(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0F) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3F) | 0x80);

        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }
}
