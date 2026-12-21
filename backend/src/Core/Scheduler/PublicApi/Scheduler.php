<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Scheduler\Internal\DueFile;
use Kcms\Core\Scheduler\Internal\JobState;
use Kcms\Core\Scheduler\Internal\JobStateStore;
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
 * not.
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
     * work to it.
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
                throw new \InvalidArgumentException(sprintf('Invalid job "%s": use a lower-case ID and an interval of at least one second.', $job->id()));
            }
            if (isset($ids[$job->id()])) {
                throw new \LogicException(sprintf('The job "%s" is registered twice.', $job->id()));
            }
            $ids[$job->id()] = true;
        }
        $this->jobs = $jobs;
        $this->dueFile = new DueFile(new ConfigurationStore($paths->tmpDirectory()));
        $this->states = new JobStateStore($persistence);
        $this->lock = new RunnerLock($persistence);
    }

    /**
     * Whether a request trigger should run work: a job is due, the
     * registered jobs changed since the last run, or nothing is known yet.
     * While cron runs, request triggers back off.
     */
    public function isDue(): bool
    {
        $due = $this->dueFile->read();
        if (null === $due || Schedule::fingerprint($this->intervals()) !== $due['jobs']) {
            return true;
        }
        $now = $this->now();
        if (null !== $due['cronSeenAt'] && $now - $due['cronSeenAt'] < self::CRON_BACKOFF_SECONDS) {
            return false;
        }

        return $due['nextDueAt'] <= $now;
    }

    /**
     * Runs the due jobs, if the trigger should, within the budget.
     * Failures of the scheduler itself are logged and reported, never
     * thrown, so a trigger cannot break the request that carries it.
     *
     * @param null|TimeBudget $budget the default budget of this process if null
     */
    public function runDueWork(Trigger $trigger, ?TimeBudget $budget = null): RunReport
    {
        try {
            if (!$this->shouldRun($trigger)) {
                return new RunReport(RunStatus::NotDue);
            }

            return $this->run($budget ?? $this->defaultBudget(), $trigger, fn (array $states): array => $this->dueJobs($states));
        } catch (\Throwable $error) {
            $this->logger->error('Scheduler run failed', ['trigger' => $trigger->name, 'exception' => $error]);
            $this->pauseAfterFailure();

            return new RunReport(RunStatus::Failed);
        }
    }

    /**
     * Runs the listed jobs now, due or not, in the given order, each ID once,
     * within the lock and the time budget (ADR 033). A job that does not start
     * before the budget ends is not in the report.
     *
     * @param list<string>    $jobIds
     * @param null|TimeBudget $budget the default budget of this process if null
     *
     * @throws UnknownJobs before anything runs, if an ID is not registered
     */
    public function runJobs(array $jobIds, ?TimeBudget $budget = null): RunReport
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
            throw new UnknownJobs($unknown);
        }

        try {
            return $this->run($budget ?? $this->defaultBudget(), Trigger::Manual, static fn (): array => $selected, forced: true);
        } catch (\Throwable $error) {
            $this->logger->error('Scheduler run failed', ['trigger' => Trigger::Manual->name, 'forced' => true, 'exception' => $error]);
            $this->pauseAfterFailure();

            return new RunReport(RunStatus::Failed);
        }
    }

    private function shouldRun(Trigger $trigger): bool
    {
        return match ($trigger) {
            Trigger::Request => $this->isDue(),
            Trigger::Cron => $this->recordCron(),
            Trigger::Manual => true,
        };
    }

    /**
     * Records that cron runs, so request triggers back off, and tells
     * whether work is due without the back-off.
     */
    private function recordCron(): bool
    {
        $now = $this->now();
        $due = $this->dueFile->read();
        $fingerprint = Schedule::fingerprint($this->intervals());
        $isDue = null === $due || $fingerprint !== $due['jobs'] || $due['nextDueAt'] <= $now;
        $this->dueFile->write($isDue ? $now : $due['nextDueAt'], $fingerprint, $now);

        return $isDue;
    }

    /**
     * @param \Closure(array<string, JobState>): list<Job> $select picks the jobs to run from the job states
     */
    private function run(TimeBudget $budget, Trigger $trigger, \Closure $select, bool $forced = false): RunReport
    {
        $token = $this->lock->acquire($this->now(), (int) ceil($budget->remainingSeconds()) + self::LOCK_MARGIN_SECONDS);
        if (null === $token) {
            return new RunReport(RunStatus::Locked);
        }

        try {
            $states = $this->states->all();
            $runs = [];
            foreach ($select($states) as $job) {
                if ($budget->isExhausted()) {
                    break;
                }
                [$states[$job->id()], $runs[]] = $this->runJob($job, $budget, $states[$job->id()] ?? null, $trigger, $forced);
            }
            $now = $this->now();
            $this->dueFile->write(Schedule::nextDueAt($this->intervals(), $states, $now), Schedule::fingerprint($this->intervals()), $this->dueFile->read()['cronSeenAt'] ?? null);

            return new RunReport(RunStatus::Ran, $runs);
        } finally {
            $this->lock->release($token);
        }
    }

    /**
     * @return array{JobState, JobRun}
     */
    private function runJob(Job $job, TimeBudget $budget, ?JobState $state, Trigger $trigger, bool $forced): array
    {
        $started = hrtime(true);

        try {
            $result = $job->run($budget);
        } catch (\Throwable $error) {
            $failures = ($state->failures ?? 0) + 1;
            $delay = RetryDelay::afterFailures($failures);
            $this->logger->error('Scheduled job failed', [
                'job' => $job->id(),
                'trigger' => $trigger->name,
                ...($forced ? ['forced' => true] : []),
                'failures' => $failures,
                'retryInSeconds' => $delay,
                'exception' => $error,
            ]);
            $now = $this->now();
            $failed = new JobState($job->id(), $now + $delay, $failures);
            $this->states->save($failed, $now);

            return [$failed, new JobRun($job->id(), JobOutcome::Failed)];
        }

        $now = $this->now();
        $outcome = JobResult::Done === $result ? JobOutcome::Done : JobOutcome::MoreWork;
        $this->logger->info('Scheduled job ran', [
            'job' => $job->id(),
            'trigger' => $trigger->name,
            ...($forced ? ['forced' => true] : []),
            'outcome' => $outcome->name,
            'durationMs' => intdiv(hrtime(true) - $started, 1_000_000),
        ]);
        $next = new JobState($job->id(), JobOutcome::Done === $outcome ? $now + $job->interval() : $now);
        $this->states->save($next, $now);

        return [$next, new JobRun($job->id(), $outcome)];
    }

    /**
     * @param array<string, JobState> $states
     *
     * @return list<Job>
     */
    private function dueJobs(array $states): array
    {
        $due = Schedule::dueJobIds($this->intervals(), $states, $this->now());

        return array_values(array_filter($this->jobs, static fn (Job $job): bool => in_array($job->id(), $due, true)));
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

    private function pauseAfterFailure(): void
    {
        try {
            $due = $this->dueFile->read();
            $this->dueFile->write($this->now() + self::FAILURE_PAUSE_SECONDS, Schedule::fingerprint($this->intervals()), $due['cronSeenAt'] ?? null);
        } catch (\Throwable $error) {
            $this->logger->error('Scheduler due time not written', ['exception' => $error]);
        }
    }

    private function now(): int
    {
        return $this->clock->now()->getTimestamp();
    }
}
