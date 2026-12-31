<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\UpdateMode;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Model\UpdateStep;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;
use Kcms\Features\Packages\Domain\Ports\AllSourcesFailure;
use Kcms\Features\Packages\Domain\Ports\ClaimUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\CompileErrorsFailure;
use Kcms\Features\Packages\Domain\Ports\CoreMigrations;
use Kcms\Features\Packages\Domain\Ports\DatabaseBackup;
use Kcms\Features\Packages\Domain\Ports\DigestFailure;
use Kcms\Features\Packages\Domain\Ports\MigrateCoreFailure;
use Kcms\Features\Packages\Domain\Ports\OpenUpdatesFailure;
use Kcms\Features\Packages\Domain\Ports\PackageWorkspace;
use Kcms\Features\Packages\Domain\Ports\PlaceReleaseFailure;
use Kcms\Features\Packages\Domain\Ports\ReadManifestFailure;
use Kcms\Features\Packages\Domain\Ports\ReadUpdateModeFailure;
use Kcms\Features\Packages\Domain\Ports\RepositoryClient;
use Kcms\Features\Packages\Domain\Ports\SourceStore;
use Kcms\Features\Packages\Domain\Ports\UpdateModeStore;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;
use Kcms\Features\Packages\Domain\Ports\WorkDirectoryFailure;
use Psr\Log\LoggerInterface;

/**
 * The update run (ADR 017, ADR 018): works through the steps of one update
 * at a time, saves the progress after each step, and stops when the time
 * of the scheduler run is up, so the next run continues where it stopped.
 *
 * An update that an administrator requested starts at once. One that only
 * waits starts in automatic mode, after its retry time, and if it runs on
 * this PHP version.
 *
 * Each step is marked as started before it runs. A step that is still
 * marked when the next run begins was interrupted, for example by a fatal
 * error, and fails the update instead of being repeated.
 *
 * After the switch the update waits in Verifying for the health check of
 * the first request on the new code. If none settles it in time, the run
 * rolls it back.
 */
final readonly class UpdateRunner
{
    public const int VERIFY_TIMEOUT_SECONDS = 600;

    public function __construct(
        private UpdateStore $updates,
        private SourceStore $sources,
        private UpdateModeStore $mode,
        private RepositoryClient $repository,
        private PackageWorkspace $workspace,
        private ActiveInstallation $installation,
        private DatabaseBackup $backup,
        private CoreMigrations $coreMigrations,
        private UpdateRecovery $recovery,
        private Clock $clock,
        private LoggerInterface $logger,
        private PhpRequirement $php = new PhpRequirement(),
    ) {}

    /**
     * Continues the open updates while $hasTime allows. A step that fails
     * rolls its update back and records the reason as its last error.
     *
     * @param \Closure(): bool $hasTime whether another step may start
     *
     * @return bool|RunUpdatesFailure whether work is left for the next run
     */
    #[\NoDiscard]
    public function run(\Closure $hasTime): bool|RunUpdatesFailure
    {
        $open = $this->updates->open();
        if ($open instanceof OpenUpdatesFailure) {
            $this->logger->error('Update run failed', ['failure' => $open]);

            return RunUpdatesFailure::UpdatesUnavailable;
        }

        $modeUnreadable = false;
        foreach ($open as $update) {
            $now = $this->clock->now();

            switch ($update->status) {
                case UpdateStatus::Verifying:
                    $since = (int) ($update->progress(UpdateRecovery::VERIFYING_SINCE) ?? '0');
                    if ($now->getTimestamp() - $since < self::VERIFY_TIMEOUT_SECONDS) {
                        return true;
                    }
                    $claimed = $this->updates->claim($update->id, UpdateStatus::Verifying, UpdateStatus::Settling, $now);
                    if ($claimed instanceof ClaimUpdateFailure) {
                        $this->logger->error('Update run failed', ['update' => $update->id, 'failure' => $claimed]);

                        return RunUpdatesFailure::UpdatesUnavailable;
                    }
                    if ($claimed) {
                        $this->recovery->fail($update, 'No request on the new code passed the health check in time.');
                    }

                    return true;

                case UpdateStatus::Settling:
                    $since = $update->stepStartedAt?->getTimestamp() ?? 0;
                    if ($now->getTimestamp() - $since < self::VERIFY_TIMEOUT_SECONDS) {
                        return true;
                    }
                    $this->recovery->fail($update, 'The health check did not finish.');

                    return true;

                case UpdateStatus::Pending:
                    if (null !== $update->retryAt && $update->retryAt > $now) {
                        continue 2;
                    }
                    if (null !== $this->php->check($update->entry)) {
                        // It waits for another PHP version or another release.
                        continue 2;
                    }
                    $mode = $this->mode->read();
                    if ($mode instanceof ReadUpdateModeFailure) {
                        // Updates that are requested or under way still go on.
                        $modeUnreadable = true;

                        continue 2;
                    }
                    if (UpdateMode::Manual === $mode) {
                        continue 2;
                    }

                    return $this->start($update, $hasTime);

                case UpdateStatus::Requested:
                    return $this->start($update, $hasTime);

                case UpdateStatus::Running:
                    return $this->continue($update, $hasTime);

                default:
                    continue 2;
            }
        }

        return $modeUnreadable ? RunUpdatesFailure::ModeUnreadable : false;
    }

    /**
     * @param \Closure(): bool $hasTime
     */
    #[\NoDiscard]
    private function start(PackageUpdate $update, \Closure $hasTime): bool|RunUpdatesFailure
    {
        $update = $update->withStatus(UpdateStatus::Running);
        $failure = $this->updates->save($update, $this->clock->now());
        if (null !== $failure) {
            $this->logger->error('Update run failed', ['update' => $update->id, 'failure' => $failure]);

            return RunUpdatesFailure::UpdatesUnavailable;
        }
        $this->logger->info('Update started', ['package' => $update->packageId(), 'from' => $update->fromVersion, 'to' => $update->toVersion(), 'attempt' => $update->attempts + 1]);

        return $this->continue($update, $hasTime);
    }

    /**
     * @param \Closure(): bool $hasTime
     */
    #[\NoDiscard]
    private function continue(PackageUpdate $update, \Closure $hasTime): bool|RunUpdatesFailure
    {
        if (null !== $update->stepStartedAt) {
            $this->recovery->fail($update, 'The step was interrupted.');

            return true;
        }
        while (UpdateStatus::Running === $update->status && $hasTime()) {
            $started = $update->startingStep($this->clock->now());
            $failure = $this->updates->save($started, $this->clock->now());
            if (null !== $failure) {
                $this->logger->error('Update run failed', ['update' => $update->id, 'failure' => $failure]);

                return RunUpdatesFailure::UpdatesUnavailable;
            }

            // A bug unwinds through the step; the update is rolled back
            // before the run ends, as for a step that failed, unless the
            // bug was in the rollback of a failed step, which recorded it.
            $performed = false;

            try {
                $next = $this->perform($started);
                $performed = true;
            } finally {
                if (!$performed && !$this->isRecordedAsFailed($started)) {
                    $this->stepFailed($started, 'The step broke off with an unexpected error.');
                }
            }
            if (null === $next) {
                return true;
            }
            $failure = $this->updates->save($next, $this->clock->now());
            if (null !== $failure) {
                $this->logger->error('Update run failed', ['update' => $update->id, 'failure' => $failure]);

                return RunUpdatesFailure::UpdatesUnavailable;
            }
            $update = $next;
        }

        return true;
    }

    /**
     * Runs the update's current step and returns it at the next one.
     *
     * @return null|PackageUpdate null if the step failed and the update is rolled back
     */
    private function perform(PackageUpdate $update): ?PackageUpdate
    {
        return match ($update->step) {
            UpdateStep::Download => $this->download($update),
            UpdateStep::Extract => $this->extract($update),
            UpdateStep::Check => $this->check($update),
            UpdateStep::Place => $this->place($update),
            UpdateStep::Pause => $this->pause($update),
            UpdateStep::Snapshot => $this->snapshot($update),
            UpdateStep::Migrate => $this->migrate($update),
            UpdateStep::Activate => $this->activate($update),
            UpdateStep::Verify, UpdateStep::Done => throw new Unrecoverable(sprintf('a running update is at a step up to Activate, not %s', $update->step->value)),
        };
    }

    private function download(PackageUpdate $update): ?PackageUpdate
    {
        $sources = $this->sources->all();
        if ($sources instanceof AllSourcesFailure) {
            return $this->stepFailed($update, sprintf('The repository sources cannot be read: %s.', $sources->name));
        }
        $source = null;
        foreach ($sources as $candidate) {
            if ($candidate->id === $update->sourceId) {
                $source = $candidate;
            }
        }
        if (null === $source) {
            return $this->stepFailed($update, 'The source of the update no longer exists.');
        }
        $work = $this->workspace->workDirectory($update->id);
        if ($work instanceof WorkDirectoryFailure) {
            return $this->stepFailed($update, ErrorText::ofWorkDirectory($work));
        }
        $archive = $work.'/package.zip';
        $url = $source->fileUrl($update->entry->location);
        $failure = $this->repository->download($url, $archive, $update->entry->size);
        if (null !== $failure) {
            return $this->stepFailed($update, ErrorText::ofDownload($failure, $url, $update->entry->size, $archive));
        }
        $digest = $this->workspace->digest($archive);
        if ($digest instanceof DigestFailure) {
            return $this->stepFailed($update, ErrorText::ofDigest($digest));
        }
        [$sha256, $size] = $digest;
        if ($size !== $update->entry->size || !hash_equals($update->entry->sha256, $sha256)) {
            return $this->stepFailed($update, 'The archive does not match the size and SHA-256 digest of the index entry.');
        }

        return $update->withProgress([UpdateRecovery::ARCHIVE => $archive])->at(UpdateStep::Extract);
    }

    private function extract(PackageUpdate $update): ?PackageUpdate
    {
        $archive = $this->required($update, UpdateRecovery::ARCHIVE);
        if (null === $archive) {
            return null;
        }
        $work = $this->workspace->workDirectory($update->id);
        if ($work instanceof WorkDirectoryFailure) {
            return $this->stepFailed($update, ErrorText::ofWorkDirectory($work));
        }
        $stage = $work.'/stage';
        $failure = $this->workspace->extract($archive, $stage, $update->type());
        if (null !== $failure) {
            return $this->stepFailed($update, ErrorText::ofExtract($failure));
        }
        $manifest = $this->workspace->manifest($stage);
        if ($manifest instanceof ReadManifestFailure) {
            return $this->stepFailed($update, ErrorText::ofManifest($manifest));
        }
        $mismatch = ManifestMatch::check($manifest, $update->entry);
        if (null !== $mismatch) {
            return $this->stepFailed($update, ErrorText::ofManifestCheck($mismatch));
        }

        return $update->withProgress([UpdateRecovery::STAGE => $stage])->at(UpdateStep::Check);
    }

    private function check(PackageUpdate $update): ?PackageUpdate
    {
        $stage = $this->required($update, UpdateRecovery::STAGE);
        if (null === $stage) {
            return null;
        }
        if ($this->installation->isDevelopmentRelease()) {
            return $this->stepFailed($update, 'The development release is never replaced by an update.');
        }
        $unsuitable = $this->php->check($update->entry);
        if (null !== $unsuitable) {
            // The PHP version changed since the update started.
            $constraint = PhpRequirement::constraint($update->entry);

            return $this->stepFailed($update, match ($unsuitable) {
                CheckPhpRequirementFailure::InvalidConstraint => sprintf('The release requires PHP %s, which is no valid version constraint.', $constraint),
                CheckPhpRequirementFailure::NotSatisfied => sprintf('The release requires PHP %s; this server runs %s.', $constraint, $this->php->phpVersion),
            });
        }
        $errors = $this->workspace->compileErrors($stage);
        if ($errors instanceof CompileErrorsFailure) {
            return $this->stepFailed($update, ErrorText::ofCompile($errors, $stage));
        }
        if ([] !== $errors) {
            return $this->stepFailed($update, 'PHP files do not compile: '.implode('; ', array_slice($errors, 0, 5)));
        }

        return $update->at(UpdateStep::Place);
    }

    private function place(PackageUpdate $update): ?PackageUpdate
    {
        $stage = $this->required($update, UpdateRecovery::STAGE);
        if (null === $stage) {
            return null;
        }
        $placed = $this->workspace->placeRelease($stage, $update->toVersion(), $this->installation->activeRelease()[0]);
        if ($placed instanceof PlaceReleaseFailure) {
            return $this->stepFailed($update, ErrorText::ofPlace($placed));
        }

        return $update->withProgress([UpdateRecovery::PLACED => $placed])->at(UpdateStep::Pause);
    }

    private function pause(PackageUpdate $update): ?PackageUpdate
    {
        $failure = $this->installation->pause();
        if (null !== $failure) {
            return $this->stepFailed($update, ErrorText::ofPause($failure));
        }

        return $update->withProgress([UpdateRecovery::PAUSED => '1'])->at(UpdateStep::Snapshot);
    }

    private function snapshot(PackageUpdate $update): ?PackageUpdate
    {
        $work = $this->workspace->workDirectory($update->id);
        if ($work instanceof WorkDirectoryFailure) {
            return $this->stepFailed($update, ErrorText::ofWorkDirectory($work));
        }
        $file = $work.'/snapshot.php';
        $failure = $this->backup->take($file);
        if (null !== $failure) {
            return $this->stepFailed($update, ErrorText::ofTakeBackup($failure, $file));
        }

        return $update->withProgress([UpdateRecovery::SNAPSHOT => $file])->at(UpdateStep::Migrate);
    }

    private function migrate(PackageUpdate $update): ?PackageUpdate
    {
        $placed = $this->required($update, UpdateRecovery::PLACED);
        if (null === $placed) {
            return null;
        }
        $versions = $this->coreMigrations->migrate($placed);
        if ($versions instanceof MigrateCoreFailure) {
            return $this->stepFailed($update, ErrorText::ofMigrations($versions));
        }
        $this->logger->info('Update migrations ran', ['package' => $update->packageId(), 'versions' => $versions]);

        return $update->at(UpdateStep::Activate);
    }

    private function activate(PackageUpdate $update): ?PackageUpdate
    {
        $placed = $this->required($update, UpdateRecovery::PLACED);
        if (null === $placed) {
            return null;
        }
        [$code, $release] = $this->installation->activeRelease();
        $update = $update->withProgress([UpdateRecovery::PREVIOUS_CODE => $code, UpdateRecovery::PREVIOUS_RELEASE => $release, UpdateRecovery::ACTIVATED => '1']);
        // Saved first: a rollback must know the previous release even if the switch breaks off.
        if (null !== $this->updates->save($update, $this->clock->now())) {
            return $this->stepFailed($update, 'The progress of the update cannot be saved.');
        }
        $failure = $this->installation->switchRelease($placed, $update->toVersion());
        if (null !== $failure) {
            return $this->stepFailed($update, ErrorText::ofSwitch($failure));
        }

        $now = $this->clock->now();
        $update = $update->withProgress([UpdateRecovery::VERIFYING_SINCE => (string) $now->getTimestamp()])->withStatus(UpdateStatus::Verifying)->at(UpdateStep::Verify);
        if (null !== $this->updates->save($update, $now)) {
            return $this->stepFailed($update, 'The progress of the update cannot be saved.');
        }
        $paused = $this->installation->pause($update->id);
        if (null !== $paused) {
            return $this->stepFailed($update, ErrorText::ofPause($paused));
        }
        $this->logger->info('Update activated', ['package' => $update->packageId(), 'to' => $update->toVersion()]);

        return $update;
    }

    /**
     * The saved progress under the key; null if it is missing, which fails
     * the step.
     */
    private function required(PackageUpdate $update, string $key): ?string
    {
        $value = $update->progress($key);
        if (null === $value) {
            $this->stepFailed($update, sprintf('The progress of the update has no "%s".', $key));
        }

        return $value;
    }

    /**
     * Whether a failed attempt of the started update is recorded already.
     */
    private function isRecordedAsFailed(PackageUpdate $started): bool
    {
        $saved = $this->updates->find($started->id);

        return $saved instanceof PackageUpdate && $saved->attempts > $started->attempts;
    }

    /**
     * Rolls the update back and records the reason as its last error.
     */
    private function stepFailed(PackageUpdate $update, string $reason): null
    {
        // A step may have saved progress, such as the previous release, before it failed.
        $saved = $this->updates->find($update->id);
        $this->recovery->fail($saved instanceof PackageUpdate ? $saved : $update, $reason);

        return null;
    }
}
