<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api\Controllers;

use Kcms\Features\Packages\Domain\PublicApi\FailedUpdateAttempt;
use Kcms\Features\Packages\Domain\PublicApi\FailedUpdateStep;
use Kcms\Features\Packages\Domain\PublicApi\UpdateMode;
use Kcms\Features\Packages\Domain\PublicApi\UpdatesOverview as UpdatesOverviewView;
use Kcms\Features\Packages\Domain\PublicApi\UpdateState;
use Kcms\Features\Packages\Domain\PublicApi\UpdateView;
use Kcms\Features\Packages\Presentation\Api\Models\UpdateFailure;
use Kcms\Features\Packages\Presentation\Api\Models\UpdatesOverview;
use Kcms\Features\Packages\Presentation\Api\Models\UpdatesOverviewLastCheck;
use Kcms\Features\Packages\Presentation\Api\Models\UpdatesOverviewLastCompleted;
use Kcms\Features\Packages\Presentation\Api\Models\UpdatesOverviewUpdate;

/**
 * The response model of the state of the updates.
 */
final readonly class UpdatesOverviewModel
{
    public static function of(UpdatesOverviewView $overview): UpdatesOverview
    {
        return new UpdatesOverview(
            $overview->installedVersion,
            match ($overview->mode) {
                UpdateMode::Automatic => 'automatic',
                UpdateMode::Manual => 'manual',
            },
            null === $overview->lastCheck ? null : new UpdatesOverviewLastCheck(self::time($overview->lastCheck->at), $overview->lastCheck->failed),
            null === $overview->lastCompleted ? null : new UpdatesOverviewLastCompleted($overview->lastCompleted->version, self::time($overview->lastCompleted->at)),
            null === $overview->update ? null : self::update($overview->update),
        );
    }

    private static function update(UpdateView $update): UpdatesOverviewUpdate
    {
        return new UpdatesOverviewUpdate(
            $update->id,
            $update->version,
            $update->changesUrl,
            match ($update->state) {
                UpdateState::Available => 'available',
                UpdateState::Waiting => 'waiting',
                UpdateState::Preparing => 'preparing',
                UpdateState::Failed => 'failed',
                UpdateState::Unsuitable => 'unsuitable',
            },
            $update->requiredPhp,
            null === $update->failure ? null : self::failure($update->failure),
        );
    }

    private static function failure(FailedUpdateAttempt $failure): UpdateFailure
    {
        return new UpdateFailure(
            match ($failure->step) {
                FailedUpdateStep::Download => 'download',
                FailedUpdateStep::Extract => 'extract',
                FailedUpdateStep::Check => 'check',
                FailedUpdateStep::Place => 'place',
                FailedUpdateStep::Pause => 'pause',
                FailedUpdateStep::Snapshot => 'snapshot',
                FailedUpdateStep::Migrate => 'migrate',
                FailedUpdateStep::Activate => 'activate',
                FailedUpdateStep::Verify => 'verify',
            },
            $failure->detail,
            self::time($failure->at),
            null === $failure->retryAt ? null : self::time($failure->retryAt),
        );
    }

    private static function time(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format(\DateTimeInterface::ATOM);
    }
}
