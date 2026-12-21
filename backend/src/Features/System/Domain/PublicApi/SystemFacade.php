<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Scheduler\PublicApi\JobOutcome;
use Kcms\Core\Scheduler\PublicApi\JobRun;
use Kcms\Core\Scheduler\PublicApi\RunJobsFailure;
use Kcms\Core\Scheduler\PublicApi\RunReport;
use Kcms\Core\Scheduler\PublicApi\RunStatus;
use Kcms\Core\Scheduler\PublicApi\Scheduler;
use Kcms\Core\Scheduler\PublicApi\Trigger;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;

/**
 * The triggers of the scheduled work that callers reach through the API
 * (ADR 033): the browser's tick and, for administrators, running the due
 * or the listed jobs now. Administrators also read information about the
 * installation here.
 */
final readonly class SystemFacade
{
    public function __construct(
        private Scheduler $scheduler,
        private Security $security,
        private InstallationPaths $paths,
    ) {}

    /**
     * Runs due work, if any. Everyone may call it: it starts only work
     * that is due anyway and returns nothing about it.
     */
    #[Unprotected]
    public function tick(): void
    {
        $this->scheduler->runDueWork(Trigger::Request);
    }

    /**
     * Runs the jobs that are due by their stored state now, without
     * waiting for a trigger.
     */
    public function runDueJobs(): JobsRunReport
    {
        // Transitional (ADR 037): System is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(SystemPermission::RunJobs));

        return self::report($this->scheduler->runDueWork(Trigger::Manual));
    }

    /**
     * Runs the listed jobs now, due or not, in the listed order.
     *
     * @param list<string> $jobIds
     *
     * @throws SystemFailed with SystemProblem::UnknownJob when a listed job is not registered
     */
    public function runJobs(array $jobIds): JobsRunReport
    {
        // Transitional (ADR 037): System is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(SystemPermission::RunJobs));

        $report = $this->scheduler->runJobs($jobIds);
        if ($report instanceof RunJobsFailure) {
            // Transitional (ADR 037): System is migrated in a later slice.
            throw new SystemFailed(SystemProblem::UnknownJob, sprintf('Unknown jobs: %s.', implode(', ', $report->unknownJobIds)));
        }

        return self::report($report);
    }

    /**
     * Information about the installation, by group.
     */
    public function info(): SystemInfo
    {
        // Transitional (ADR 037): System is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(SystemPermission::ReadInfo));

        return new SystemInfo(new KcmsInfo($this->paths->releaseId, $this->paths->isDevelopmentRelease()));
    }

    private static function report(RunReport $report): JobsRunReport
    {
        return new JobsRunReport(
            match ($report->status) {
                RunStatus::Locked => JobsRunStatus::Locked,
                RunStatus::Failed => JobsRunStatus::Failed,
                RunStatus::Ran, RunStatus::NotDue => JobsRunStatus::Ran,
            },
            array_map(static fn (JobRun $run): JobRunSummary => new JobRunSummary($run->jobId, match ($run->outcome) {
                JobOutcome::Done => JobRunOutcome::Done,
                JobOutcome::MoreWork => JobRunOutcome::MoreWork,
                JobOutcome::Failed => JobRunOutcome::Failed,
            }), $report->jobs),
        );
    }
}
