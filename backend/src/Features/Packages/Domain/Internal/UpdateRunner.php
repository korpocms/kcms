<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Composer\Semver\Semver;
use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Packages\Domain\Extensions\PluginInspectionFailed;
use Kcms\Features\Packages\Domain\Extensions\PluginInspector;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\PluginRecord;
use Kcms\Features\Packages\Domain\Model\UpdateRejected;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Model\UpdateStep;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;
use Kcms\Features\Packages\Domain\Ports\CoreMigrations;
use Kcms\Features\Packages\Domain\Ports\DatabaseBackup;
use Kcms\Features\Packages\Domain\Ports\PackageWorkspace;
use Kcms\Features\Packages\Domain\Ports\PluginMigrations;
use Kcms\Features\Packages\Domain\Ports\PluginRegistry;
use Kcms\Features\Packages\Domain\Ports\RepositoryClient;
use Kcms\Features\Packages\Domain\Ports\SourceStore;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;
use Psr\Log\LoggerInterface;

/**
 * The update run (ADR 017, ADR 018): works through the steps of one update
 * at a time, saves the progress after each step, and stops when the time
 * of the scheduler run is up, so the next run continues where it stopped.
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
        private RepositoryClient $repository,
        private PackageWorkspace $workspace,
        private ActiveInstallation $installation,
        private DatabaseBackup $backup,
        private CoreMigrations $coreMigrations,
        private PluginMigrations $pluginMigrations,
        private PluginRegistry $registry,
        private PluginInspector $inspector,
        private UpdateRecovery $recovery,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * Continues the open updates while $hasTime allows.
     *
     * @param \Closure(): bool $hasTime whether another step may start
     *
     * @return bool whether work is left for the next run
     */
    public function run(\Closure $hasTime): bool
    {
        foreach ($this->updates->open() as $update) {
            $now = $this->clock->now();

            switch ($update->status) {
                case UpdateStatus::Verifying:
                    $since = (int) ($update->progress(UpdateRecovery::VERIFYING_SINCE) ?? '0');
                    if ($now->getTimestamp() - $since < self::VERIFY_TIMEOUT_SECONDS) {
                        return true;
                    }
                    if ($this->updates->claim($update->id, UpdateStatus::Verifying, UpdateStatus::Settling, $now)) {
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
                    $update = $update->withStatus(UpdateStatus::Running);
                    $this->updates->save($update, $now);
                    $this->logger->info('Update started', ['package' => $update->packageId(), 'from' => $update->fromVersion, 'to' => $update->toVersion(), 'attempt' => $update->attempts + 1]);

                    return $this->continue($update, $hasTime);

                case UpdateStatus::Running:
                    return $this->continue($update, $hasTime);

                default:
                    continue 2;
            }
        }

        return false;
    }

    /**
     * @param \Closure(): bool $hasTime
     */
    private function continue(PackageUpdate $update, \Closure $hasTime): bool
    {
        if (null !== $update->stepStartedAt) {
            $this->recovery->fail($update, 'The step was interrupted.');

            return true;
        }
        while (UpdateStatus::Running === $update->status && $hasTime()) {
            $started = $update->startingStep($this->clock->now());
            $this->updates->save($started, $this->clock->now());

            try {
                $update = $this->perform($started);
            } catch (\Throwable $error) {
                // A step may have saved progress, such as the previous release, before it failed.
                $this->recovery->fail($this->updates->find($started->id) ?? $started, $error->getMessage());

                return true;
            }
            $this->updates->save($update, $this->clock->now());
        }

        return true;
    }

    /**
     * Runs the update's current step and returns it at the next one.
     *
     * @throws UpdateRejected
     */
    private function perform(PackageUpdate $update): PackageUpdate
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
            UpdateStep::Verify, UpdateStep::Done => throw new UpdateRejected(sprintf('The update run does not handle the step %s.', $update->step->value)),
        };
    }

    private function download(PackageUpdate $update): PackageUpdate
    {
        $source = null;
        foreach ($this->sources->all() as $candidate) {
            if ($candidate->id === $update->sourceId) {
                $source = $candidate;
            }
        }
        if (null === $source) {
            throw new UpdateRejected('The source of the update no longer exists.');
        }
        $archive = $this->workspace->workDirectory($update->id).'/package.zip';
        $this->repository->download($source->fileUrl($update->entry->location), $archive, $update->entry->size);
        [$sha256, $size] = $this->workspace->digest($archive);
        if ($size !== $update->entry->size || !hash_equals($update->entry->sha256, $sha256)) {
            throw new UpdateRejected('The archive does not match the size and SHA-256 digest of the index entry.');
        }

        return $update->withProgress([UpdateRecovery::ARCHIVE => $archive])->at(UpdateStep::Extract);
    }

    private function extract(PackageUpdate $update): PackageUpdate
    {
        $stage = $this->workspace->workDirectory($update->id).'/stage';
        $this->workspace->extract(self::required($update, UpdateRecovery::ARCHIVE), $stage, $update->type());
        ManifestMatch::check($this->workspace->manifest($stage), $update->entry);

        return $update->withProgress([UpdateRecovery::STAGE => $stage])->at(UpdateStep::Check);
    }

    private function check(PackageUpdate $update): PackageUpdate
    {
        $stage = self::required($update, UpdateRecovery::STAGE);
        if (PackageType::Core === $update->type()) {
            if ($this->installation->isDevelopmentRelease()) {
                throw new UpdateRejected('The development release is never replaced by an update.');
            }
            $php = $update->entry->requires['php'] ?? null;
            if (null !== $php && !Semver::satisfies(PHP_VERSION, $php)) {
                throw new UpdateRejected(sprintf('The release requires PHP %s; this server runs %s.', $php, PHP_VERSION));
            }
        } else {
            try {
                $this->inspector->inspect($stage);
            } catch (PluginInspectionFailed $failed) {
                throw new UpdateRejected($failed->getMessage(), 0, $failed);
            }
        }
        $errors = $this->workspace->compileErrors($stage);
        if ([] !== $errors) {
            throw new UpdateRejected('PHP files do not compile: '.implode('; ', array_slice($errors, 0, 5)));
        }

        return $update->at(UpdateStep::Place);
    }

    private function place(PackageUpdate $update): PackageUpdate
    {
        $stage = self::required($update, UpdateRecovery::STAGE);
        $placed = PackageType::Core === $update->type()
            ? $this->workspace->placeRelease($stage, $update->toVersion(), $this->installation->activeRelease()[0])
            : $this->workspace->placePlugin($stage, $update->packageId(), $update->toVersion(), $this->plugin($update)->path);

        return $update->withProgress([UpdateRecovery::PLACED => $placed])->at(UpdateStep::Pause);
    }

    private function pause(PackageUpdate $update): PackageUpdate
    {
        $this->installation->pause();

        return $update->withProgress([UpdateRecovery::PAUSED => '1'])->at(UpdateStep::Snapshot);
    }

    private function snapshot(PackageUpdate $update): PackageUpdate
    {
        $file = $this->workspace->workDirectory($update->id).'/snapshot.php';
        $this->backup->take(PackageType::Plugin === $update->type() ? $update->packageId() : null, $file);

        return $update->withProgress([UpdateRecovery::SNAPSHOT => $file])->at(UpdateStep::Migrate);
    }

    private function migrate(PackageUpdate $update): PackageUpdate
    {
        $placed = self::required($update, UpdateRecovery::PLACED);
        if (PackageType::Core === $update->type()) {
            $versions = $this->coreMigrations->migrate($placed);
        } else {
            try {
                $description = $this->inspector->inspect($placed);
            } catch (PluginInspectionFailed $failed) {
                throw new UpdateRejected($failed->getMessage(), 0, $failed);
            }
            $versions = null === $description->migrationsNamespace || null === $description->migrationsDirectory
                ? []
                : $this->pluginMigrations->migrate($update->packageId(), $description->migrationsNamespace, $description->migrationsDirectory);
        }
        $this->logger->info('Update migrations ran', ['package' => $update->packageId(), 'versions' => $versions]);

        return $update->at(UpdateStep::Activate);
    }

    private function activate(PackageUpdate $update): PackageUpdate
    {
        $placed = self::required($update, UpdateRecovery::PLACED);
        if (PackageType::Core === $update->type()) {
            [$code, $release] = $this->installation->activeRelease();
            $update = $update->withProgress([UpdateRecovery::PREVIOUS_CODE => $code, UpdateRecovery::PREVIOUS_RELEASE => $release, UpdateRecovery::ACTIVATED => '1']);
            // Saved first: a rollback must know the previous release even if the switch breaks off.
            $this->updates->save($update, $this->clock->now());
            $this->installation->switchRelease($placed, $update->toVersion());
        } else {
            $record = $this->plugin($update);
            $update = $update->withProgress([UpdateRecovery::PREVIOUS_PATH => $record->path, UpdateRecovery::PREVIOUS_VERSION => $record->version, UpdateRecovery::ACTIVATED => '1']);
            $this->updates->save($update, $this->clock->now());
            $this->installation->publishPluginFiles($placed, $update->packageId(), $update->toVersion());
            $this->registry->save(new PluginRecord($record->id, $update->toVersion(), $record->sourceId, $record->state, $placed, $record->installedAt, $record->failedReason));
        }

        $now = $this->clock->now();
        $update = $update->withProgress([UpdateRecovery::VERIFYING_SINCE => (string) $now->getTimestamp()])->withStatus(UpdateStatus::Verifying)->at(UpdateStep::Verify);
        $this->updates->save($update, $now);
        $this->installation->pause($update->id);
        $this->logger->info('Update activated', ['package' => $update->packageId(), 'to' => $update->toVersion()]);

        return $update;
    }

    /**
     * @throws UpdateRejected
     */
    private function plugin(PackageUpdate $update): PluginRecord
    {
        $record = $this->registry->find($update->packageId());
        if (null === $record || $record->sourceId !== $update->sourceId) {
            throw new UpdateRejected('The plugin is no longer installed from the source of the update.');
        }

        return $record;
    }

    /**
     * @throws UpdateRejected
     */
    private static function required(PackageUpdate $update, string $key): string
    {
        return $update->progress($key) ?? throw new UpdateRejected(sprintf('The progress of the update has no "%s".', $key));
    }
}
