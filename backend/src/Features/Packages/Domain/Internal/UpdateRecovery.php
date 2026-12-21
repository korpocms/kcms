<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Model\UpdateStep;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;
use Kcms\Features\Packages\Domain\Ports\DatabaseBackup;
use Kcms\Features\Packages\Domain\Ports\PackageWorkspace;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;
use Psr\Log\LoggerInterface;

/**
 * Ends an update (ADR 017, ADR 018): completes it after a passed health
 * check, or fails it and puts the installation back.
 *
 * A failure before the pause only cleans up. A failure during the pause
 * restores the snapshot, reactivates the previous code, and ends the
 * pause, so the installation keeps running on the previous version. The
 * attempt counts; after the third the update is abandoned and no longer
 * retried automatically.
 *
 * The rollback leaves the directory of the failed release in place: the
 * request that rolls back may run its code. The next attempt replaces it.
 */
final readonly class UpdateRecovery
{
    public const int RETRY_DELAY_SECONDS = 3600;

    /** Progress keys. */
    public const string ARCHIVE = 'archive';

    public const string STAGE = 'stage';

    public const string PLACED = 'placed';

    public const string PAUSED = 'paused';

    public const string SNAPSHOT = 'snapshot';

    public const string PREVIOUS_CODE = 'previousCode';

    public const string PREVIOUS_RELEASE = 'previousRelease';

    public const string ACTIVATED = 'activated';

    public const string VERIFYING_SINCE = 'verifyingSince';

    public function __construct(
        private UpdateStore $updates,
        private PackageWorkspace $workspace,
        private ActiveInstallation $installation,
        private DatabaseBackup $backup,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * Ends the pause, removes the previous version's files and the work
     * directory, and records the update as completed.
     */
    public function complete(PackageUpdate $update): PackageUpdate
    {
        $this->installation->unpause();
        $completed = $update->withStatus(UpdateStatus::Completed)->at(UpdateStep::Done);
        $this->updates->save($completed, $this->clock->now());

        try {
            $previous = $update->progress(self::PREVIOUS_CODE);
            if (null !== $previous && $previous !== $update->progress(self::PLACED)) {
                $this->workspace->removeInstalled($previous);
            }
            $this->workspace->removeWorkDirectory($update->id);
        } catch (\Throwable $error) {
            $this->logger->warning('Update cleanup failed', ['update' => $update->id, 'exception' => $error]);
        }
        $this->logger->info('Update completed', ['package' => $update->packageId(), 'from' => $update->fromVersion, 'to' => $update->toVersion()]);

        return $completed;
    }

    /**
     * Puts the installation back as it was before the update and records
     * the failed attempt.
     */
    public function fail(PackageUpdate $update, string $reason): PackageUpdate
    {
        $problems = [];
        $snapshot = $update->progress(self::SNAPSHOT);
        if (null !== $snapshot) {
            try {
                $this->backup->restore($snapshot);
            } catch (\Throwable $error) {
                $problems[] = 'restoring the snapshot failed: '.$error->getMessage();
                $this->logger->critical('Snapshot restore failed', ['update' => $update->id, 'exception' => $error]);
            }
        }
        if (null !== $update->progress(self::ACTIVATED)) {
            try {
                $this->reactivate($update);
            } catch (\Throwable $error) {
                $problems[] = 'reactivating the previous version failed: '.$error->getMessage();
                $this->logger->critical('Reactivation failed', ['update' => $update->id, 'exception' => $error]);
            }
        }
        $placed = $update->progress(self::PLACED);
        if (null !== $placed && null === $update->progress(self::ACTIVATED) && !$update->step->isPaused()) {
            // Nothing has loaded code from it yet.
            $this->workspace->removeInstalled($placed);
        }
        if (null !== $update->progress(self::PAUSED)) {
            $this->installation->unpause();
        }
        $this->workspace->removeWorkDirectory($update->id);

        $now = $this->clock->now();
        $failed = $update->failed(
            implode('; ', [sprintf('%s: %s', $update->step->value, $reason), ...$problems]),
            $now->modify(sprintf('+%d seconds', self::RETRY_DELAY_SECONDS)),
        );
        $this->updates->save($failed, $now);
        $this->logger->error('Update failed', [
            'package' => $update->packageId(),
            'from' => $update->fromVersion,
            'to' => $update->toVersion(),
            'step' => $update->step->value,
            'attempts' => $failed->attempts,
            'abandoned' => UpdateStatus::Abandoned === $failed->status,
            'reason' => $failed->lastError,
        ]);

        return $failed;
    }

    private function reactivate(PackageUpdate $update): void
    {
        $code = $update->progress(self::PREVIOUS_CODE);
        $release = $update->progress(self::PREVIOUS_RELEASE);
        if (null !== $code && null !== $release) {
            $this->installation->switchRelease($code, $release);
        }
    }
}
