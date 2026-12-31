<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Failure;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\Scheduler\Internal\AcquireLockFailure;
use Kcms\Core\Scheduler\Internal\DueFile;
use Kcms\Core\Scheduler\Internal\JobState;
use Kcms\Core\Scheduler\Internal\JobStateStore;
use Kcms\Core\Scheduler\Internal\ReadJobStatesFailure;
use Kcms\Core\Scheduler\Internal\RequestedJobs;
use Kcms\Core\Scheduler\Internal\RetryDelay;
use Kcms\Core\Scheduler\Internal\RunnerLock;
use Kcms\Core\Scheduler\Internal\Schedule;
use Psr\Log\LoggerInterface;

/**
 * Runs background work without a long-running process (ADR 033). The
 * triggers, after the response of a request, the browser's
 * v1/system.tick, and the cron script, call runDueWork(); the scheduler
 * decides whether anything is due, takes the lock, and runs the due jobs
 * within the time budget. runJobs() forces named jobs to run now, due or
 * not; runSoon() leaves a job to the next trigger.
 *
 * The due check of a request reads one cached timestamp from the data
 * directory and does nothing else while no job is due. The job states in
 * the database are read only by a run. Besides the registered jobs, the
 * scheduler always runs the expiry job, which deletes expired rows from
 * the declared expiring tables.
 */
final class Scheduler
{
    public const int DEFAULT_BUDGET_SECONDS = 20;

    /**
     * While cron has run within this time, request triggers leave the
     * work to it, except work that was begun or requested.
     */
    public const int CRON_BACKOFF_SECONDS = 3600;

    /**
     * The lock outlives the budget by this much. A runner that died is
     * replaced after the budget and this margin.
     */
    public const int LOCK_MARGIN_SECONDS = 300;

    /**
     * After the scheduler itself failed, for example while its tables are
     * missing, requests try again only after this delay.
     */
    public const int FAILURE_PAUSE_SECONDS = 60;

    /** @var list<Job> */
    private readonly array $jobs;

    private readonly DueFile $dueFile;

    private readonly RequestedJobs $requested;

    private readonly JobStateStore $states;

    private readonly RunnerLock $lock;

    /**
     * @param list<Job>           $jobs           the jobs of the features
     * @param list<ExpiringTable> $expiringTables the expiring tables of the core modules and features
     */
    public function __construct(
        Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        InstallationPaths $paths,
        array $jobs = [],
        array $expiringTables = [],
        private readonly int $budgetSeconds = self::DEFAULT_BUDGET_SECONDS,
    ) {
        $jobs = [...$jobs, new ExpiryJob($persistence, $clock, $logger, $expiringTables)];
        $ids = [];
        foreach ($jobs as $job) {
            if (1 !== preg_match('/^[a-z][a-z0-9_.:-]{0,127}$/', $job->id()) || $job->interval() < 1) {
                throw new Unrecoverable(sprintf('a job has a lower-case ID and an interval of at least one second, not "%s" every %d seconds', $job->id(), $job->interval()));
            }
            if (isset($ids[$job->id()])) {
                throw new Unrecoverable(sprintf('each job is registered once, but "%s" is registered twice', $job->id()));
            }
            $ids[$job->id()] = true;
        }
        $this->jobs = $jobs;
        $files = new ConfigurationStore($paths->tmpDirectory());
        $this->dueFile = new DueFile($files);
        $this->requested = new RequestedJobs($files, $logger);
        $this->states = new JobStateStore($persistence, $logger);
        $this->lock = new RunnerLock($persistence, $logger);
    }

    /**
     * Whether a request trigger should run work: a job is due, the
     * registered jobs changed since the last run, or nothing is known yet.
     * While cron runs, request triggers back off, unless a job stopped
     * with more work or was requested: an update must not wait for the
     * next cron run in the middle of its pause (ADR 018).
     */
    public function isDue(): bool
    {
        if ($this->hasRequestedJob()) {
            return true;
        }
        $due = $this->dueFile->read();
        if (null === $due || Schedule::fingerprint($this->intervals()) !== $due['jobs']) {
            return true;
        }
        $now = $this->now();
        if (!$due['moreWork'] && null !== $due['cronSeenAt'] && $now - $due['cronSeenAt'] < self::CRON_BACKOFF_SECONDS) {
            return false;
        }

        return $due['nextDueAt'] <= $now;
    }

    /**
     * Runs the due jobs, if the trigger should, within the budget.
     * Failures of the scheduler itself are logged and reported, never
     * returned, so a trigger cannot break the request that carries it. A
     * bug in a job or in the scheduler ends the run (ADR 037).
     *
     * @param null|TimeBudget $budget the default budget of this process if null
     */
    public function runDueWork(Trigger $trigger, ?TimeBudget $budget = null): RunReport
    {
        if (Trigger::Cron === $trigger) {
            // Records that cron runs, so request triggers back off, and
            // decides whether work is due without the back-off.
            $now = $this->now();
            $due = $this->dueFile->read();
            $fingerprint = Schedule::fingerprint($this->intervals());
            $isDue = $this->hasRequestedJob() || null === $due || $fingerprint !== $due['jobs'] || $due['nextDueAt'] <= $now;
            $failure = $this->dueFile->write($isDue ? $now : $due['nextDueAt'], $fingerprint, $now, $due['moreWork'] ?? false);
            if (null !== $failure) {
                return $this->failed($trigger, false, $failure);
            }
        } else {
            $isDue = Trigger::Manual === $trigger || $this->isDue();
        }
        if (!$isDue) {
            return new RunReport(RunStatus::NotDue);
        }

        return $this->run($budget ?? $this->defaultBudget(), $trigger, $this->dueJobs(...));
    }

    /**
     * Runs the listed jobs now, due or not, in the given order, each ID once,
     * within the lock and the time budget (ADR 033). A job that does not start
     * before the budget ends is not in the report. If an ID is not
     * registered, nothing runs.
     *
     * @param list<string>    $jobIds
     * @param null|TimeBudget $budget the default budget of this process if null
     */
    #[\NoDiscard]
    public function runJobs(array $jobIds, ?TimeBudget $budget = null): RunJobsFailure|RunReport
    {
        $registered = [];
        foreach ($this->jobs as $job) {
            $registered[$job->id()] = $job;
        }
        $selected = [];
        $unknown = [];
        foreach (array_values(array_unique($jobIds)) as $id) {
            if (isset($registered[$id])) {
                $selected[] = $registered[$id];
            } else {
                $unknown[] = $id;
            }
        }
        if ([] !== $unknown) {
            return new RunJobsFailure($unknown);
        }

        return $this->run($budget ?? $this->defaultBudget(), Trigger::Manual, static fn (): array => $selected, forced: true);
    }

    /**
     * Leaves the job to the next trigger, which runs it due or not, also
     * while cron runs. A trigger whose budget ends before the job starts
     * leaves it to the next one. For work that cannot wait for its
     * interval, such as when runJobs() finds the lock taken: the run that
     * holds it may have passed the job already.
     */
    public function runSoon(string $jobId): void
    {
        $this->requested->add($jobId);
    }

    /**
     * Takes the lock, runs the selected jobs, and releases the lock, also
     * when a bug unwinds the run.
     *
     * @param \Closure(array<string, JobState>): list<Job> $select picks the jobs to run from the job states
     */
    private function run(TimeBudget $budget, Trigger $trigger, \Closure $select, bool $forced = false): RunReport
    {
        $token = $this->lock->acquire($this->now(), (int) ceil($budget->remainingSeconds()) + self::LOCK_MARGIN_SECONDS);
        if ($token instanceof AcquireLockFailure) {
            return match ($token) {
                AcquireLockFailure::HeldByAnotherRunner => new RunReport(RunStatus::Locked),
                AcquireLockFailure::RandomnessUnavailable, AcquireLockFailure::DatabaseFailed => $this->failed($trigger, $forced, $token),
            };
        }

        try {
            $report = $this->runLocked($budget, $trigger, $select, $forced);
        } finally {
            // The lock logs a failure to release itself; it expires on its own.
            $released = $this->lock->release($token);
        }
        if (null !== $released && RunStatus::Failed !== $report->status) {
            return $this->failed($trigger, $forced, $released);
        }

        return $report;
    }

    /**
     * @param \Closure(array<string, JobState>): list<Job> $select picks the jobs to run from the job states
     */
    private function runLocked(TimeBudget $budget, Trigger $trigger, \Closure $select, bool $forced): RunReport
    {
        $states = $this->states->all();
        if ($states instanceof ReadJobStatesFailure) {
            return $this->failed($trigger, $forced, $states);
        }
        $runs = [];
        foreach ($select($states) as $job) {
            if ($budget->isExhausted()) {
                break;
            }
            $this->requested->take($job->id());
            [$states[$job->id()], $runs[]] = $this->runJob($job, $budget, $states[$job->id()] ?? null, $trigger, $forced);
            $failure = $this->states->save($states[$job->id()], $this->now());
            if (null !== $failure) {
                return $this->failed($trigger, $forced, $failure);
            }
        }
        $now = $this->now();
        $nextDueAt = Schedule::nextDueAt($this->intervals(), $states, $now);
        $due = $this->dueFile->read();
        // A job this run did not reach may still have more work.
        $moreWork = array_any($runs, static fn (JobRun $run): bool => JobOutcome::MoreWork === $run->outcome) || (($due['moreWork'] ?? false) && $nextDueAt <= $now);
        $failure = $this->dueFile->write($nextDueAt, Schedule::fingerprint($this->intervals()), $due['cronSeenAt'] ?? null, $moreWork);
        if (null !== $failure) {
            return $this->failed($trigger, $forced, $failure);
        }

        return new RunReport(RunStatus::Ran, $runs);
    }

    /**
     * Runs one job and returns its next state, which the caller saves.
     *
     * @return array{JobState, JobRun}
     */
    private function runJob(Job $job, TimeBudget $budget, ?JobState $state, Trigger $trigger, bool $forced): array
    {
        $started = hrtime(true);
        $ran = false;

        try {
            $result = $job->run($budget);
            $ran = true;
        } finally {
            if (!$ran) {
                // A bug unwinds through the job and ends the run. Record
                // the failure first, so the next run waits instead of
                // crashing on the same job again and again.
                $this->recordCrash($job, $state);
            }
        }
        $now = $this->now();
        if ($result instanceof RunJobFailure) {
            $failures = ($state->failures ?? 0) + 1;
            $delay = RetryDelay::afterFailures($failures);
            $this->logger->error('Scheduled job failed', [
                'job' => $job->id(),
                'trigger' => $trigger->name,
                ...($forced ? ['forced' => true] : []),
                'failures' => $failures,
                'retryInSeconds' => $delay,
                'failure' => $result,
            ]);

            return [new JobState($job->id(), $now + $delay, $failures), new JobRun($job->id(), JobOutcome::Failed)];
        }

        $outcome = match ($result) {
            JobResult::Done => JobOutcome::Done,
            JobResult::MoreWork => JobOutcome::MoreWork,
        };
        $this->logger->info('Scheduled job ran', [
            'job' => $job->id(),
            'trigger' => $trigger->name,
            ...($forced ? ['forced' => true] : []),
            'outcome' => $outcome->name,
            'durationMs' => intdiv(hrtime(true) - $started, 1_000_000),
        ]);

        return [new JobState($job->id(), JobOutcome::Done === $outcome ? $now + $job->interval() : $now), new JobRun($job->id(), $outcome)];
    }

    /**
     * @param array<string, JobState> $states
     *
     * @return list<Job>
     */
    private function dueJobs(array $states): array
    {
        $due = Schedule::dueJobIds($this->intervals(), $states, $this->now());

        return array_values(array_filter($this->jobs, fn (Job $job): bool => in_array($job->id(), $due, true) || $this->requested->has($job->id())));
    }

    private function hasRequestedJob(): bool
    {
        return array_any($this->jobs, fn (Job $job): bool => $this->requested->has($job->id()));
    }

    /**
     * @return array<string, int> the interval of each job, by job ID
     */
    private function intervals(): array
    {
        $intervals = [];
        foreach ($this->jobs as $job) {
            $intervals[$job->id()] = $job->interval();
        }

        return $intervals;
    }

    private function defaultBudget(): TimeBudget
    {
        $started = $_SERVER['REQUEST_TIME_FLOAT'] ?? null;

        return TimeBudget::forProcess(
            $this->clock,
            $this->budgetSeconds,
            (int) ini_get('max_execution_time'),
            is_float($started) ? max(0.0, microtime(true) - $started) : 0.0,
        );
    }

    /**
     * Logs a failure of the scheduler itself and pauses the request
     * triggers.
     */
    private function failed(Trigger $trigger, bool $forced, Failure $failure): RunReport
    {
        $this->logger->error('Scheduler run failed', [
            'trigger' => $trigger->name,
            ...($forced ? ['forced' => true] : []),
            'failure' => $failure,
        ]);
        $this->pauseAfterFailure();

        return new RunReport(RunStatus::Failed);
    }

    private function recordCrash(Job $job, ?JobState $state): void
    {
        $now = $this->now();
        $failures = ($state->failures ?? 0) + 1;
        $delay = RetryDelay::afterFailures($failures);
        $this->logger->error('Scheduled job crashed', ['job' => $job->id(), 'failures' => $failures, 'retryInSeconds' => $delay]);
        $failure = $this->states->save(new JobState($job->id(), $now + $delay, $failures), $now);
        if (null !== $failure) {
            $this->logger->error('Crashed job state not saved', ['job' => $job->id(), 'failure' => $failure]);
        }
        $this->pauseAfterFailure();
    }

    private function pauseAfterFailure(): void
    {
        $due = $this->dueFile->read();
        $failure = $this->dueFile->write($this->now() + self::FAILURE_PAUSE_SECONDS, Schedule::fingerprint($this->intervals()), $due['cronSeenAt'] ?? null, $due['moreWork'] ?? false);
        if (null !== $failure) {
            $this->logger->error('Scheduler due time not written', ['failure' => $failure]);
        }
    }

    private function now(): int
    {
        return $this->clock->now()->getTimestamp();
    }
}
