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

    /** The step and the time of the last failed attempt, kept for the administrators. */
    public const string FAILED_STEP = 'failedStep';

    public const string FAILED_AT = 'failedAt';

    public function __construct(
        private UpdateStore $updates,
        private PackageWorkspace $workspace,
        private ActiveInstallation $installation,
        private DatabaseBackup $backup,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * Ends the pause, records the update as completed, and removes the
     * previous version's files and the work directory.
     */
    public function complete(PackageUpdate $update): void
    {
        $unpaused = $this->installation->unpause();
        if (null !== $unpaused) {
            // The next request finds the update completed and ends the pause.
            $this->logger->critical('Update pause not ended', ['update' => $update->id, 'failure' => $unpaused]);
        }
        $saved = $this->updates->save($update->withStatus(UpdateStatus::Completed)->at(UpdateStep::Done), $this->clock->now());
        if (null !== $saved) {
            // The update still counts as open, so a later rollback needs
            // the previous release and the snapshot in the work directory.
            $this->logger->critical('Completed update not recorded', ['update' => $update->id, 'failure' => $saved]);

            return;
        }

        $previous = $update->progress(self::PREVIOUS_CODE);
        if (null !== $previous && $previous !== $update->progress(self::PLACED)) {
            $removed = $this->workspace->removeInstalled($previous);
            if (null !== $removed) {
                $this->logger->warning('Update cleanup failed', ['update' => $update->id, 'directory' => $previous, 'failure' => $removed]);
            }
        }
        $this->removeWorkDirectory($update);
        $this->logger->info('Update completed', ['package' => $update->packageId(), 'from' => $update->fromVersion, 'to' => $update->toVersion()]);
    }

    /**
     * Puts the installation back as it was before the update and records
     * the failed attempt.
     *
     * Each part of the rollback runs even if an earlier one fails, or
     * breaks off with a bug; such a bug unwinds after the failed attempt
     * is recorded.
     */
    public function fail(PackageUpdate $update, string $reason): void
    {
        $problems = [];
        $this->rollBack(
            [
                ['restoring the snapshot', fn (): ?string => $this->restoreSnapshot($update)],
                ['reactivating the previous version', fn (): ?string => $this->reactivate($update)],
                ['removing the new release', fn (): ?string => $this->removePlaced($update)],
                ['ending the pause', fn (): ?string => $this->unpause($update)],
                ['removing the work directory', fn (): ?string => $this->removeWorkDirectory($update)],
            ],
            $problems,
            fn (array $problems): null => $this->record($update, $reason, $problems),
        );
    }

    /**
     * Runs the first action, then the others and the record, also while
     * a bug in the action unwinds.
     *
     * @param list<array{string, \Closure(): ?string}> $actions  the label and the action, which returns its problem
     * @param list<string>                             $problems the problems so far
     * @param \Closure(list<string>): null             $record
     */
    private function rollBack(array $actions, array $problems, \Closure $record): void
    {
        if ([] === $actions) {
            $record($problems);

            return;
        }
        [$label, $action] = array_shift($actions);
        $completed = false;

        try {
            $problem = $action();
            if (null !== $problem) {
                $problems[] = sprintf('%s failed: %s', $label, $problem);
            }
            $completed = true;
        } finally {
            if (!$completed) {
                $problems[] = $label.' broke off with an unexpected error';
            }
            $this->rollBack($actions, $problems, $record);
        }
    }

    private function restoreSnapshot(PackageUpdate $update): ?string
    {
        $snapshot = $update->progress(self::SNAPSHOT);
        $failure = null === $snapshot ? null : $this->backup->restore($snapshot);
        if (null === $failure) {
            return null;
        }
        $this->logger->critical('Snapshot restore failed', ['update' => $update->id, 'failure' => $failure]);

        return ErrorText::ofRestoreBackup($failure, (string) $snapshot);
    }

    private function reactivate(PackageUpdate $update): ?string
    {
        $code = $update->progress(self::PREVIOUS_CODE);
        $release = $update->progress(self::PREVIOUS_RELEASE);
        if (null === $update->progress(self::ACTIVATED) || null === $code || null === $release) {
            return null;
        }
        $failure = $this->installation->switchRelease($code, $release);
        if (null === $failure) {
            return null;
        }
        $this->logger->critical('Reactivation failed', ['update' => $update->id, 'failure' => $failure]);

        return ErrorText::ofSwitch($failure);
    }

    private function removePlaced(PackageUpdate $update): null
    {
        $placed = $update->progress(self::PLACED);
        if (null === $placed || null !== $update->progress(self::ACTIVATED) || $update->step->isPaused()) {
            // Code may have been loaded from it; the next attempt replaces it.
            return null;
        }
        $failure = $this->workspace->removeInstalled($placed);
        if (null !== $failure) {
            $this->logger->warning('Update cleanup failed', ['update' => $update->id, 'directory' => $placed, 'failure' => $failure]);
        }

        return null;
    }

    private function unpause(PackageUpdate $update): ?string
    {
        $failure = null === $update->progress(self::PAUSED) ? null : $this->installation->unpause();
        if (null === $failure) {
            return null;
        }
        $this->logger->critical('Update pause not ended', ['update' => $update->id, 'failure' => $failure]);

        return ErrorText::ofUnpause($failure);
    }

    private function removeWorkDirectory(PackageUpdate $update): null
    {
        $failure = $this->workspace->removeWorkDirectory($update->id);
        if (null !== $failure) {
            $this->logger->warning('Update cleanup failed', ['update' => $update->id, 'failure' => $failure]);
        }

        return null;
    }

    /**
     * Records the failed attempt with the reason and the problems of the
     * rollback as its last error, and its step and time as its progress.
     *
     * @param list<string> $problems
     */
    private function record(PackageUpdate $update, string $reason, array $problems): null
    {
        $now = $this->clock->now();
        $failed = $update->failed(
            implode('; ', [sprintf('%s: %s', $update->step->value, $reason), ...$problems]),
            $now->modify(sprintf('+%d seconds', self::RETRY_DELAY_SECONDS)),
            [self::FAILED_STEP => $update->step->value, self::FAILED_AT => $now->format(\DateTimeInterface::ATOM)],
        );
        $saved = $this->updates->save($failed, $now);
        if (null !== $saved) {
            // The update stays marked at its step; the next run fails it as interrupted.
            $this->logger->critical('Failed update not recorded', ['update' => $update->id, 'failure' => $saved]);
        }
        $this->logger->error('Update failed', [
            'package' => $update->packageId(),
            'from' => $update->fromVersion,
            'to' => $update->toVersion(),
            'step' => $update->step->value,
            'attempts' => $failed->attempts,
            'abandoned' => UpdateStatus::Abandoned === $failed->status,
            'reason' => $failed->lastError,
        ]);

        return null;
    }
}
