<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Packages\Domain\Model\CoreUpdates;
use Kcms\Features\Packages\Domain\Model\CurrentUpdate;
use Kcms\Features\Packages\Domain\Model\CurrentUpdateState;
use Kcms\Features\Packages\Domain\Model\FailedAttempt;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\UpdateMode;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Model\UpdateStep;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;
use Kcms\Features\Packages\Domain\Ports\AllSourcesFailure;
use Kcms\Features\Packages\Domain\Ports\ReadUpdateModeFailure;
use Kcms\Features\Packages\Domain\Ports\RequestUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\SaveUpdateModeStoreFailure;
use Kcms\Features\Packages\Domain\Ports\SourceStore;
use Kcms\Features\Packages\Domain\Ports\UpdateModeStore;
use Kcms\Features\Packages\Domain\Ports\UpdatesOfPackageFailure;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;
use Psr\Log\LoggerInterface;

/**
 * What administrators ask of the updates (PRD 003): the state of the
 * core's updates, to install the one that is shown, and whether found
 * ones start by themselves.
 */
final readonly class UpdateRequests
{
    public function __construct(
        private UpdateStore $updates,
        private SourceStore $sources,
        private UpdateModeStore $mode,
        private ActiveInstallation $installation,
        private Clock $clock,
        private LoggerInterface $logger,
        private PhpRequirement $php = new PhpRequirement(),
    ) {}

    #[\NoDiscard]
    public function overview(): CoreUpdates|OverviewFailure
    {
        $mode = $this->mode->read();
        if ($mode instanceof ReadUpdateModeFailure) {
            return OverviewFailure::ModeUnreadable;
        }
        $sources = $this->sources->all();
        if ($sources instanceof AllSourcesFailure) {
            return OverviewFailure::SourcesUnavailable;
        }
        $updates = $this->updates->ofPackage(UpdateCheck::CORE_PACKAGE_ID);
        if ($updates instanceof UpdatesOfPackageFailure) {
            $this->logger->error('Updates not read', ['package' => UpdateCheck::CORE_PACKAGE_ID, 'failure' => $updates]);

            return OverviewFailure::UpdatesUnavailable;
        }

        $lastCheck = null;
        foreach ($sources as $source) {
            if ($source->official) {
                $lastCheck = $source->lastCheck;

                break;
            }
        }
        $shown = $this->shown($updates);

        return new CoreUpdates($this->installation->activeRelease()[1], $mode, $lastCheck, self::lastCompleted($updates), null === $shown ? null : $this->current($shown, $mode));
    }

    /**
     * Requests the update, which the update run then starts in either
     * mode. It gets one attempt.
     */
    #[\NoDiscard]
    public function install(string $id): ?InstallFailure
    {
        $updates = $this->updates->ofPackage(UpdateCheck::CORE_PACKAGE_ID);
        if ($updates instanceof UpdatesOfPackageFailure) {
            $this->logger->error('Updates not read', ['package' => UpdateCheck::CORE_PACKAGE_ID, 'failure' => $updates]);

            return InstallFailure::UpdatesUnavailable;
        }
        $shown = $this->shown($updates);
        if (null !== $shown && self::isUnderWay($shown)) {
            return InstallFailure::AlreadyRunning;
        }
        if ($shown?->id !== $id) {
            return InstallFailure::Superseded;
        }
        if (null !== $this->php->check($shown->entry)) {
            return InstallFailure::Unsuitable;
        }
        $requested = $this->updates->request($id, $this->clock->now());
        if ($requested instanceof RequestUpdateFailure) {
            return InstallFailure::UpdatesUnavailable;
        }
        if ($requested) {
            $this->logger->info('Update requested', ['package' => $shown->packageId(), 'from' => $shown->fromVersion, 'to' => $shown->toVersion()]);

            return null;
        }
        // It changed since it was read: a run started it, or a check superseded it.
        $now = $this->updates->find($id);

        return $now instanceof PackageUpdate && UpdateStatus::Superseded === $now->status ? InstallFailure::Superseded : InstallFailure::AlreadyRunning;
    }

    /**
     * Changes the mode. It decides only whether an update that waits
     * starts by itself: one that is requested or under way goes on, and
     * failed attempts still count.
     */
    #[\NoDiscard]
    public function changeMode(UpdateMode $mode): ?ChangeUpdateModeFailure
    {
        $failure = $this->mode->save($mode);
        if (null !== $failure) {
            return match ($failure) {
                SaveUpdateModeStoreFailure::FileNotWritten => ChangeUpdateModeFailure::StorageFailed,
            };
        }
        $this->logger->info('Update mode changed', ['mode' => $mode->value]);

        return null;
    }

    private static function isUnderWay(PackageUpdate $update): bool
    {
        return $update->status->isOpen() && UpdateStatus::Pending !== $update->status;
    }

    /**
     * The update to show: the one under way, else the one that waits, else
     * the newest one KCMS gave up on. One that is not newer than the
     * installed version is history; the development release has none.
     *
     * @param list<PackageUpdate> $updates
     */
    private function shown(array $updates): ?PackageUpdate
    {
        if ($this->installation->isDevelopmentRelease()) {
            return null;
        }
        $installed = $this->installation->activeRelease()[1];
        $waiting = null;
        $abandoned = null;
        foreach ($updates as $update) {
            if (self::isUnderWay($update)) {
                return $update;
            }
            if (!self::isNewer($update->toVersion(), $installed)) {
                continue;
            }
            if (UpdateStatus::Pending === $update->status) {
                $waiting = $update;
            }
            if (UpdateStatus::Abandoned === $update->status && (null === $abandoned || self::isNewer($update->toVersion(), $abandoned->toVersion()))) {
                $abandoned = $update;
            }
        }

        return $waiting ?? $abandoned;
    }

    private static function isNewer(string $version, string $than): bool
    {
        $version = SemanticVersion::parse($version);
        $than = SemanticVersion::parse($than);

        return $version instanceof SemanticVersion && $than instanceof SemanticVersion && $version->compareTo($than) > 0;
    }

    /**
     * @param list<PackageUpdate> $updates
     */
    private static function lastCompleted(array $updates): ?PackageUpdate
    {
        $last = null;
        foreach ($updates as $update) {
            if (UpdateStatus::Completed === $update->status && (null === $last || $update->changedAt > $last->changedAt)) {
                $last = $update;
            }
        }

        return $last;
    }

    private function current(PackageUpdate $update, UpdateMode $mode): CurrentUpdate
    {
        if (UpdateStatus::Requested === $update->status) {
            return new CurrentUpdate($update, CurrentUpdateState::Waiting);
        }
        if (!in_array($update->status, [UpdateStatus::Pending, UpdateStatus::Abandoned], true)) {
            return new CurrentUpdate($update, CurrentUpdateState::Preparing);
        }
        if (null !== $this->php->check($update->entry)) {
            return new CurrentUpdate($update, CurrentUpdateState::Unsuitable, requiredPhp: PhpRequirement::constraint($update->entry));
        }
        if (null === $update->lastError) {
            return new CurrentUpdate($update, CurrentUpdateState::Available);
        }

        return new CurrentUpdate($update, CurrentUpdateState::Failed, failure: new FailedAttempt(
            self::failedStep($update, $update->lastError),
            $update->lastError,
            self::failedAt($update),
            UpdateStatus::Pending === $update->status && UpdateMode::Automatic === $mode ? $update->retryAt : null,
        ));
    }

    /**
     * An update that failed before KCMS stored the step names it only at
     * the start of its last error, as "step: reason".
     */
    private static function failedStep(PackageUpdate $update, string $lastError): UpdateStep
    {
        return UpdateStep::tryFrom($update->progress(UpdateRecovery::FAILED_STEP) ?? explode(':', $lastError, 2)[0]) ?? $update->step;
    }

    /**
     * An update that failed before KCMS stored the time has not changed
     * since it failed.
     */
    private static function failedAt(PackageUpdate $update): \DateTimeImmutable
    {
        $stored = \DateTimeImmutable::createFromFormat(\DateTimeInterface::ATOM, $update->progress(UpdateRecovery::FAILED_AT) ?? '');

        return false === $stored ? $update->changedAt : $stored;
    }
}
