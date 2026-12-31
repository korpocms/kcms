<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Scheduler;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\Scheduler\Internal\AcquireLockFailure;
use Kcms\Core\Scheduler\Internal\RunnerLock;
use Kcms\Core\Scheduler\PublicApi\ExpiringTable;
use Kcms\Core\Scheduler\PublicApi\ExpiryJob;
use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Scheduler\PublicApi\JobOutcome;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\JobRun;
use Kcms\Core\Scheduler\PublicApi\RunJobFailure;
use Kcms\Core\Scheduler\PublicApi\RunJobsFailure;
use Kcms\Core\Scheduler\PublicApi\RunReport;
use Kcms\Core\Scheduler\PublicApi\RunStatus;
use Kcms\Core\Scheduler\PublicApi\Scheduler;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Core\Scheduler\PublicApi\Trigger;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Psr\Log\AbstractLogger;
use Psr\Log\LoggerInterface;
use Psr\Log\NullLogger;

/**
 * The scheduler against the database (ADR 033): the expiry job, the lock,
 * the retry of failed jobs, and forced runs of named jobs.
 *
 * @internal
 *
 * @coversNothing
 */
final class SchedulerTest extends DatabaseTestCase
{
    private const string USER = '5c0ffee0-0000-4000-8000-000000000001';

    private TemporaryDirectory $data;

    private string $correlation;

    /** @var list<array<string, mixed>> */
    private array $jobStates = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $connection = $this->persistence->connection();
        $this->jobStates = $connection->fetchAllAssociative('SELECT * FROM core_scheduler_job');
        $connection->executeStatement('DELETE FROM core_scheduler_job');
        $connection->executeStatement("UPDATE core_scheduler_lock SET token = NULL, expires_at = '1970-01-01 00:00:00'");
        $this->data = new TemporaryDirectory();
        $this->correlation = bin2hex(random_bytes(16));
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$this->correlation]);
        $connection->executeStatement('DELETE FROM core_scheduler_job');
        foreach ($this->jobStates as $row) {
            $connection->insert('core_scheduler_job', $row);
        }
        $connection->executeStatement("UPDATE core_scheduler_lock SET token = NULL, expires_at = '1970-01-01 00:00:00'");
        $this->restoreAccessRows();
        $this->data->remove();
        parent::tearDown();
    }

    public function testTheExpiryJobDeletesExpiredRowsAndKeepsTheOthers(): void
    {
        $now = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
        $past = $now->modify('-1 hour')->format('Y-m-d H:i:s');
        $future = $now->modify('+1 hour')->format('Y-m-d H:i:s');
        $connection = $this->persistence->connection();
        $connection->insert('access_user', ['id' => self::USER, 'email' => 'expiry@verein.example', 'display_name' => 'Expiry', 'password_hash' => null, 'blocked_at' => null, 'created_at' => $past]);
        foreach (['expired' => $past, 'current' => $future] as $name => $expiresAt) {
            $connection->insert('access_session', ['token_hash' => hash('sha256', $name), 'user_id' => self::USER, 'created_at' => $past, 'last_seen_at' => $past, 'expires_at' => $expiresAt]);
            $connection->insert('access_login_attempt', ['kind' => 'account', 'subject_hash' => hash('sha256', $name), 'failed_at' => $past, 'expires_at' => $expiresAt]);
            $connection->insert('core_log', ['time' => $past, 'level' => 'info', 'channel' => 'test', 'message' => $name, 'context' => '{}', 'correlation' => $this->correlation, 'expires_at' => $expiresAt]);
        }
        // An active device has no expiry (ADR 046), however old it is.
        foreach (['expired' => $past, 'current' => $future, 'active' => null] as $name => $expiresAt) {
            $connection->insert('access_device', ['id' => $name, 'user_id' => self::USER, 'name' => $name, 'password_hash' => hash('sha256', $name), 'created_at' => '2020-01-01 00:00:00', 'last_used_at' => null, 'revoked_at' => null === $expiresAt ? null : $past, 'expires_at' => $expiresAt]);
        }

        $report = $this->scheduler(new SystemClock())->runDueWork(Trigger::Manual, TimeBudget::of(new SystemClock(), 20));

        self::assertSame(RunStatus::Ran, $report->status);
        self::assertEquals([new JobRun(ExpiryJob::ID, JobOutcome::Done)], $report->jobs);
        self::assertSame([hash('sha256', 'current')], $connection->fetchFirstColumn('SELECT token_hash FROM access_session'));
        self::assertSame([hash('sha256', 'current')], $connection->fetchFirstColumn('SELECT subject_hash FROM access_login_attempt'));
        self::assertSame(['active', 'current'], $connection->fetchFirstColumn('SELECT name FROM access_device ORDER BY name'));
        self::assertSame(['current'], $connection->fetchFirstColumn('SELECT message FROM core_log WHERE correlation = ?', [$this->correlation]));
        self::assertSame(0, self::rowCount($connection->fetchOne('SELECT COUNT(*) FROM core_log WHERE expires_at <= UTC_TIMESTAMP()')));
    }

    public function testTheExpiryJobStopsWhenItsBudgetIsExhausted(): void
    {
        $clock = new SteppingClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $past = $clock->now()->modify('-1 hour')->format('Y-m-d H:i:s');
        $connection = $this->persistence->connection();
        for ($i = 0; $i < ExpiryJob::BATCH_SIZE + 1; ++$i) {
            $connection->insert('access_login_attempt', ['kind' => 'ip', 'subject_hash' => hash('sha256', (string) $i), 'failed_at' => $past, 'expires_at' => $past]);
        }
        $job = new ExpiryJob($this->persistence, $clock, new NullLogger(), [new ExpiringTable('access_login_attempt')]);

        // Every reading of the clock takes a second: the job reads the time,
        // checks the budget, deletes one batch, and finds the budget exhausted.
        self::assertSame(JobResult::MoreWork, $job->run(TimeBudget::of($clock, 2.5)));
        self::assertSame(1, self::rowCount($connection->fetchOne('SELECT COUNT(*) FROM access_login_attempt')));
        self::assertSame(JobResult::Done, $job->run(TimeBudget::of($clock, 100)));
        self::assertSame(0, self::rowCount($connection->fetchOne('SELECT COUNT(*) FROM access_login_attempt')));
    }

    public function testADueJobRunsAgainAfterItsInterval(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.done', 600, JobResult::Done);
        $scheduler = $this->scheduler($clock, $job);

        self::assertSame(RunStatus::Ran, $scheduler->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20))->status);
        self::assertSame(1, $job->runs);
        self::assertFalse($scheduler->isDue());

        $clock->advance(599);
        self::assertSame([], $this->scheduler($clock, $job)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20))->jobs);
        $clock->advance(1);
        $this->scheduler($clock, $job)->runDueWork(Trigger::Request, TimeBudget::of($clock, 20));
        self::assertSame(2, $job->runs);
    }

    public function testAJobWithMoreWorkStaysDue(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.steps', 3600, JobResult::MoreWork);
        $scheduler = $this->scheduler($clock, $job);

        $report = $scheduler->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));

        self::assertContainsEquals(new JobRun('test.steps', JobOutcome::MoreWork), $report->jobs);
        self::assertTrue($this->scheduler($clock, $job)->isDue());
    }

    public function testAFailedJobIsRetriedWithIncreasingDelay(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.failing', 3600, null);

        $report = $this->scheduler($clock, $job)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));
        self::assertContainsEquals(new JobRun('test.failing', JobOutcome::Failed), $report->jobs);
        self::assertSame(['1', 60], $this->failuresAndDelay('test.failing', $clock));

        $clock->advance(59);
        $this->scheduler($clock, $job)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));
        self::assertSame(1, $job->runs);

        $clock->advance(1);
        $this->scheduler($clock, $job)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));
        self::assertSame(2, $job->runs);
        self::assertSame(['2', 120], $this->failuresAndDelay('test.failing', $clock));

        $job->result = JobResult::Done;
        $clock->advance(120);
        $this->scheduler($clock, $job)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));
        self::assertSame(['0', 3600], $this->failuresAndDelay('test.failing', $clock));
    }

    public function testTheLockAllowsOneRunnerUntilItIsStale(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $now = $clock->now()->getTimestamp();
        $lock = new RunnerLock($this->persistence, new NullLogger());

        $first = self::token($lock->acquire($now, 60));
        self::assertSame(AcquireLockFailure::HeldByAnotherRunner, $lock->acquire($now + 59, 60));
        self::assertSame(RunStatus::Locked, $this->scheduler($clock)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20))->status);

        // A runner that died leaves its lock; it expires.
        $second = self::token($lock->acquire($now + 60, 60));
        self::assertNull($lock->release($first));
        self::assertSame(AcquireLockFailure::HeldByAnotherRunner, $lock->acquire($now + 61, 60), 'A stale holder cannot release the lock of its successor.');

        self::assertNull($lock->release($second));
        self::token($lock->acquire($now + 61, 60));
    }

    public function testCronMakesRequestTriggersBackOff(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.done', 60, JobResult::Done);
        $statuses = [];

        $statuses[] = $this->trigger($clock, $job, Trigger::Cron);
        $statuses[] = $this->trigger($clock, $job, Trigger::Cron);
        $clock->advance(120);
        $statuses[] = $this->trigger($clock, $job, Trigger::Request);
        $statuses[] = $this->trigger($clock, $job, Trigger::Cron);

        self::assertSame([RunStatus::Ran, RunStatus::NotDue, RunStatus::NotDue, RunStatus::Ran], $statuses);
        self::assertSame(2, $job->runs);
    }

    public function testAJobWithMoreWorkContinuesWhileCronRuns(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.steps', 60, JobResult::MoreWork);

        self::assertSame(RunStatus::Ran, $this->trigger($clock, $job, Trigger::Cron));
        self::assertSame(RunStatus::Ran, $this->trigger($clock, $job, Trigger::Request));
        $job->result = JobResult::Done;
        self::assertSame(RunStatus::Ran, $this->trigger($clock, $job, Trigger::Request));

        $clock->advance(120);
        self::assertSame(RunStatus::NotDue, $this->trigger($clock, $job, Trigger::Request), 'Once the work is done, cron does it again.');
        self::assertSame(3, $job->runs);
    }

    public function testAJobRequestedWhileAnotherRunHoldsTheLockRunsAtTheNextTrigger(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.done', 60, JobResult::Done);
        // Another request asks for the job after this run has passed it.
        $job->onRun = function () use ($clock, $job): void {
            $job->onRun = null;
            $other = $this->scheduler($clock, $job);
            self::assertSame(RunStatus::Locked, self::forced($other->runJobs(['test.done'], TimeBudget::of($clock, 6)))->status);
            $other->runSoon('test.done');
        };

        self::assertSame(RunStatus::Ran, $this->trigger($clock, $job, Trigger::Cron));
        self::assertSame(RunStatus::Ran, $this->trigger($clock, $job, Trigger::Request));
        self::assertSame(2, $job->runs);
        self::assertSame(RunStatus::NotDue, $this->trigger($clock, $job, Trigger::Request), 'The request is met once.');
    }

    public function testARequestedJobThatTheBudgetDoesNotReachStaysRequested(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $slow = new SlowJob('test.slow', $clock, 20);
        $requested = new RecordingJob('test.requested', 3600, JobResult::Done);
        $this->scheduler($clock, $slow, $requested)->runDueWork(Trigger::Cron, TimeBudget::of($clock, 60));
        $clock->advance(600);
        $this->scheduler($clock, $slow, $requested)->runSoon('test.requested');

        $report = $this->scheduler($clock, $slow, $requested)->runDueWork(Trigger::Cron, TimeBudget::of($clock, 20));
        self::assertEquals([new JobRun('test.slow', JobOutcome::Done)], $report->jobs);

        $report = $this->scheduler($clock, $slow, $requested)->runDueWork(Trigger::Request, TimeBudget::of($clock, 20));
        self::assertEquals([new JobRun('test.requested', JobOutcome::Done)], $report->jobs, 'It runs at the next trigger, also while cron runs.');
        self::assertSame(RunStatus::NotDue, $this->scheduler($clock, $slow, $requested)->runDueWork(Trigger::Request, TimeBudget::of($clock, 20))->status);
    }

    public function testAForcedRunMeetsTheRequestOfItsJob(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.done', 600, JobResult::Done);
        self::assertSame(RunStatus::Ran, $this->trigger($clock, $job, Trigger::Cron));
        $this->scheduler($clock, $job)->runSoon('test.done');

        self::forced($this->scheduler($clock, $job)->runJobs(['test.done'], TimeBudget::of($clock, 20)));

        self::assertSame(RunStatus::NotDue, $this->trigger($clock, $job, Trigger::Request));
        self::assertSame(2, $job->runs);
    }

    public function testAListedJobRunsAlthoughItIsNotDue(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.done', 600, JobResult::Done);
        $this->scheduler($clock, $job)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));

        $report = self::forced($this->scheduler($clock, $job)->runJobs(['test.done'], TimeBudget::of($clock, 20)));

        self::assertSame(RunStatus::Ran, $report->status);
        self::assertEquals([new JobRun('test.done', JobOutcome::Done)], $report->jobs);
        self::assertSame(2, $job->runs);
    }

    public function testOnlyTheListedJobsRunInTheGivenOrder(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $first = new RecordingJob('test.first', 600, JobResult::Done);
        $second = new RecordingJob('test.second', 600, JobResult::MoreWork);
        $unlisted = new RecordingJob('test.unlisted', 600, JobResult::Done);

        $report = self::forced($this->scheduler($clock, $first, $second, $unlisted)->runJobs(['test.second', 'test.first'], TimeBudget::of($clock, 20)));

        self::assertEquals([new JobRun('test.second', JobOutcome::MoreWork), new JobRun('test.first', JobOutcome::Done)], $report->jobs);
        self::assertSame(0, $unlisted->runs);
    }

    public function testAJobListedTwiceRunsOnce(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.done', 600, JobResult::Done);

        $report = self::forced($this->scheduler($clock, $job)->runJobs(['test.done', ExpiryJob::ID, 'test.done'], TimeBudget::of($clock, 20)));

        self::assertEquals([new JobRun('test.done', JobOutcome::Done), new JobRun(ExpiryJob::ID, JobOutcome::Done)], $report->jobs);
        self::assertSame(1, $job->runs);
    }

    public function testAnUnknownJobIsRefusedBeforeAnythingRuns(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.done', 600, JobResult::Done);

        $refused = $this->scheduler($clock, $job)->runJobs(['test.done', 'test.missing', 'test.other'], TimeBudget::of($clock, 20));

        self::assertEquals(new RunJobsFailure(['test.missing', 'test.other']), $refused);

        self::assertSame(0, $job->runs);
        self::assertSame(0, self::rowCount($this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM core_scheduler_job')));
    }

    public function testAHeldLockStopsAForcedRun(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.done', 600, JobResult::Done);
        self::token(new RunnerLock($this->persistence, new NullLogger())->acquire($clock->now()->getTimestamp(), 60));

        $report = self::forced($this->scheduler($clock, $job)->runJobs(['test.done'], TimeBudget::of($clock, 20)));

        self::assertSame(RunStatus::Locked, $report->status);
        self::assertSame(0, $job->runs);
    }

    public function testListedJobsAfterTheEndOfTheBudgetAreLeftOut(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $slow = new SlowJob('test.slow', $clock, 20);
        $later = new RecordingJob('test.later', 600, JobResult::Done);

        $report = self::forced($this->scheduler($clock, $slow, $later)->runJobs(['test.slow', 'test.later'], TimeBudget::of($clock, 20)));

        self::assertEquals([new JobRun('test.slow', JobOutcome::Done)], $report->jobs);
        self::assertSame(0, $later->runs);
    }

    public function testAForcedJobIsDueAgainAfterItsInterval(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $job = new RecordingJob('test.done', 600, JobResult::Done);

        self::forced($this->scheduler($clock, $job)->runJobs(['test.done'], TimeBudget::of($clock, 20)));
        $clock->advance(599);
        $this->scheduler($clock, $job)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));
        self::assertSame(1, $job->runs);

        $clock->advance(1);
        $this->scheduler($clock, $job)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));
        self::assertSame(2, $job->runs);
    }

    public function testAForcedRunIsMarkedInTheLog(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $log = new SchedulerLog();

        self::forced($this->schedulerLoggingTo($log, $clock, new RecordingJob('test.done', 600, JobResult::Done))->runJobs(['test.done'], TimeBudget::of($clock, 20)));

        self::assertSame([['job' => 'test.done', 'trigger' => 'Manual', 'forced' => true]], array_map(
            static fn (array $context): array => array_intersect_key($context, ['job' => true, 'trigger' => true, 'forced' => true]),
            $log->contexts('Scheduled job ran'),
        ));
    }

    public function testAFailedJobDoesNotStopTheOthers(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $failing = new RecordingJob('test.failing', 600, null);
        $later = new RecordingJob('test.later', 600, JobResult::Done);
        $log = new SchedulerLog();

        $report = $this->schedulerLoggingTo($log, $clock, $failing, $later)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));

        self::assertSame(RunStatus::Ran, $report->status);
        self::assertEquals([
            new JobRun('test.failing', JobOutcome::Failed),
            new JobRun('test.later', JobOutcome::Done),
            new JobRun(ExpiryJob::ID, JobOutcome::Done),
        ], $report->jobs);
        self::assertSame(1, $later->runs);
        self::assertSame(['1', 60], $this->failuresAndDelay('test.failing', $clock));
        self::assertSame([['job' => 'test.failing', 'failure' => RunJobFailure::Failed]], array_map(
            static fn (array $context): array => array_intersect_key($context, ['job' => true, 'failure' => true]),
            $log->contexts('Scheduled job failed'),
        ));
    }

    public function testABugInAJobEndsTheRunAndReleasesTheLock(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $later = new RecordingJob('test.later', 600, JobResult::Done);
        $scheduler = $this->scheduler($clock, new BuggyJob(), $later);

        try {
            $scheduler->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));
            self::fail('The scheduler must not catch a bug.');
        } catch (Unrecoverable $bug) {
            self::assertSame('the test job has a bug', $bug->getMessage());
        }

        self::assertSame(0, $later->runs);
        self::token(new RunnerLock($this->persistence, new NullLogger())->acquire($clock->now()->getTimestamp(), 60));
    }

    public function testACrashedJobWaitsSoTheNextRunReachesTheOthers(): void
    {
        $clock = new FrozenClock(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $later = new RecordingJob('test.later', 600, JobResult::Done);

        try {
            $this->scheduler($clock, new BuggyJob(), $later)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));
            self::fail('The scheduler must not catch a bug.');
        } catch (Unrecoverable) {
        }

        self::assertSame(['1', 60], $this->failuresAndDelay('test.buggy', $clock));
        $report = $this->scheduler($clock, new BuggyJob(), $later)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20));
        self::assertSame(RunStatus::Ran, $report->status);
        self::assertSame(1, $later->runs);
    }

    private function trigger(Clock $clock, Job $job, Trigger $trigger): RunStatus
    {
        return $this->scheduler($clock, $job)->runDueWork($trigger, TimeBudget::of($clock, 20))->status;
    }

    private function scheduler(Clock $clock, Job ...$jobs): Scheduler
    {
        return $this->schedulerLoggingTo(new NullLogger(), $clock, ...$jobs);
    }

    private function schedulerLoggingTo(LoggerInterface $logger, Clock $clock, Job ...$jobs): Scheduler
    {
        return new Scheduler(
            $this->persistence,
            $clock,
            $logger,
            ConfigurationFixtures::paths('/code', $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE),
            array_values($jobs),
            [...AccessFacade::expiringTables(), new ExpiringTable('core_log')],
        );
    }

    private static function token(AcquireLockFailure|string $token): string
    {
        self::assertIsString($token, 'The lock must be free.');

        return $token;
    }

    private static function forced(RunJobsFailure|RunReport $report): RunReport
    {
        self::assertInstanceOf(RunReport::class, $report);

        return $report;
    }

    private static function rowCount(mixed $value): int
    {
        self::assertIsNumeric($value);

        return (int) $value;
    }

    /**
     * @return array{string, int} the stored failures and the seconds until the job is due again
     */
    private function failuresAndDelay(string $jobId, Clock $clock): array
    {
        $row = $this->persistence->connection()->fetchAssociative('SELECT failures, next_run_at FROM core_scheduler_job WHERE job_id = ?', [$jobId]);
        self::assertIsArray($row);
        self::assertIsString($row['next_run_at']);
        $next = new \DateTimeImmutable($row['next_run_at'], new \DateTimeZone('UTC'));

        self::assertIsScalar($row['failures']);

        return [(string) $row['failures'], $next->getTimestamp() - $clock->now()->getTimestamp()];
    }
}

/**
 * A job that counts its runs and returns a fixed result, or fails if the
 * result is null.
 */
final class RecordingJob implements Job
{
    public int $runs = 0;

    /** @var null|\Closure(): void */
    public ?\Closure $onRun = null;

    public function __construct(
        private readonly string $id,
        private readonly int $interval,
        public ?JobResult $result,
    ) {}

    public function id(): string
    {
        return $this->id;
    }

    public function interval(): int
    {
        return $this->interval;
    }

    public function run(TimeBudget $budget): JobResult|RunJobFailure
    {
        ++$this->runs;
        null === $this->onRun || ($this->onRun)();

        return $this->result ?? RunJobFailure::Failed;
    }
}

/**
 * A job with a bug: it throws an Unrecoverable.
 */
final class BuggyJob implements Job
{
    public function id(): string
    {
        return 'test.buggy';
    }

    public function interval(): int
    {
        return 600;
    }

    public function run(TimeBudget $budget): JobResult
    {
        throw new Unrecoverable('the test job has a bug');
    }
}

/**
 * A clock that moves on by one second every time it is read.
 */
final class SteppingClock implements Clock
{
    public function __construct(private \DateTimeImmutable $now) {}

    public function now(): \DateTimeImmutable
    {
        $now = $this->now;
        $this->now = $now->modify('+1 second');

        return $now;
    }
}

/**
 * A job that takes the given seconds of a frozen clock and is done.
 */
final class SlowJob implements Job
{
    public function __construct(
        private readonly string $id,
        private readonly FrozenClock $clock,
        private readonly int $seconds,
    ) {}

    public function id(): string
    {
        return $this->id;
    }

    public function interval(): int
    {
        return 600;
    }

    public function run(TimeBudget $budget): JobResult
    {
        $this->clock->advance($this->seconds);

        return JobResult::Done;
    }
}

/**
 * A logger that keeps the context of every record.
 */
final class SchedulerLog extends AbstractLogger
{
    /** @var list<array{string, array<mixed>}> */
    private array $records = [];

    /**
     * @param array<mixed> $context
     */
    public function log(mixed $level, string|\Stringable $message, array $context = []): void
    {
        $this->records[] = [(string) $message, $context];
    }

    /**
     * @return list<array<mixed>> the contexts of the records with the given message
     */
    public function contexts(string $message): array
    {
        $contexts = [];
        foreach ($this->records as [$recorded, $context]) {
            if ($recorded === $message) {
                $contexts[] = $context;
            }
        }

        return $contexts;
    }
}
