<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Packages\Domain\Model\CoreUpdates;
use Kcms\Features\Packages\Domain\Model\CurrentUpdate;
use Kcms\Features\Packages\Domain\Model\CurrentUpdateState;
use Kcms\Features\Packages\Domain\Model\FailedAttempt;
use Kcms\Features\Packages\Domain\Model\UpdateMode as ModelUpdateMode;
use Kcms\Features\Packages\Domain\Model\UpdateStep;

/**
 * Turns the internal state of the updates into the external model.
 */
final readonly class UpdatesOverviewMapper
{
    /** Every release is tagged with "v" and its version. */
    private const string CHANGES_URL = 'https://github.com/korpocms/kcms/compare/v%s...v%s';

    public static function overview(CoreUpdates $updates): UpdatesOverview
    {
        return new UpdatesOverview(
            $updates->installedVersion,
            match ($updates->mode) {
                ModelUpdateMode::Automatic => UpdateMode::Automatic,
                ModelUpdateMode::Manual => UpdateMode::Manual,
            },
            null === $updates->lastCheck ? null : new LastUpdateCheck($updates->lastCheck->at, $updates->lastCheck->failed),
            null === $updates->lastCompleted ? null : new CompletedUpdate($updates->lastCompleted->toVersion(), $updates->lastCompleted->changedAt),
            null === $updates->current ? null : self::update($updates->current, $updates->installedVersion),
        );
    }

    private static function update(CurrentUpdate $current, string $installedVersion): UpdateView
    {
        return new UpdateView(
            $current->update->id,
            $current->update->toVersion(),
            sprintf(self::CHANGES_URL, rawurlencode($installedVersion), rawurlencode($current->update->toVersion())),
            match ($current->state) {
                CurrentUpdateState::Available => UpdateState::Available,
                CurrentUpdateState::Waiting => UpdateState::Waiting,
                CurrentUpdateState::Preparing => UpdateState::Preparing,
                CurrentUpdateState::Failed => UpdateState::Failed,
                CurrentUpdateState::Unsuitable => UpdateState::Unsuitable,
            },
            $current->requiredPhp,
            null === $current->failure ? null : self::failure($current->failure),
        );
    }

    private static function failure(FailedAttempt $failure): FailedUpdateAttempt
    {
        return new FailedUpdateAttempt(
            match ($failure->step) {
                UpdateStep::Download => FailedUpdateStep::Download,
                UpdateStep::Extract => FailedUpdateStep::Extract,
                UpdateStep::Check => FailedUpdateStep::Check,
                UpdateStep::Place => FailedUpdateStep::Place,
                UpdateStep::Pause => FailedUpdateStep::Pause,
                UpdateStep::Snapshot => FailedUpdateStep::Snapshot,
                UpdateStep::Migrate => FailedUpdateStep::Migrate,
                UpdateStep::Activate => FailedUpdateStep::Activate,
                UpdateStep::Verify => FailedUpdateStep::Verify,
                UpdateStep::Done => throw new Unrecoverable('an update that is done does not fail'),
            },
            $failure->detail,
            $failure->at,
            $failure->retryAt,
        );
    }
}
