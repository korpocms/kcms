<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Scheduler;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Scheduler\Internal\RunnerLock;
use Kcms\Core\Scheduler\PublicApi\ExpiringTable;
use Kcms\Core\Scheduler\PublicApi\ExpiryJob;
use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Scheduler\PublicApi\JobOutcome;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\JobRun;
use Kcms\Core\Scheduler\PublicApi\RunStatus;
use Kcms\Core\Scheduler\PublicApi\Scheduler;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Core\Scheduler\PublicApi\Trigger;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Psr\Log\NullLogger;

/**
 * The scheduler against the database (ADR 033): the expiry job, the lock,
 * and the retry of failed jobs.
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
        new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths()));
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
        $connection->insert('access_user', ['id' => self::USER, 'email' => 'expiry@verein.example', 'display_name' => 'Expiry', 'password_hash' => null, 'blocked' => 0, 'created_at' => $past]);
        foreach (['expired' => $past, 'current' => $future] as $name => $expiresAt) {
            $connection->insert('access_session', ['token_hash' => hash('sha256', $name), 'user_id' => self::USER, 'created_at' => $past, 'last_seen_at' => $past, 'expires_at' => $expiresAt]);
            $connection->insert('access_login_attempt', ['kind' => 'account', 'subject_hash' => hash('sha256', $name), 'failed_at' => $past, 'expires_at' => $expiresAt]);
            $connection->insert('core_log', ['time' => $past, 'level' => 'info', 'channel' => 'test', 'message' => $name, 'context' => '{}', 'correlation' => $this->correlation, 'expires_at' => $expiresAt]);
        }

        $report = $this->scheduler(new SystemClock())->runDueWork(Trigger::Manual, TimeBudget::of(new SystemClock(), 20));

        self::assertSame(RunStatus::Ran, $report->status);
        self::assertEquals([new JobRun(ExpiryJob::ID, JobOutcome::Done)], $report->jobs);
        self::assertSame([hash('sha256', 'current')], $connection->fetchFirstColumn('SELECT token_hash FROM access_session'));
        self::assertSame([hash('sha256', 'current')], $connection->fetchFirstColumn('SELECT subject_hash FROM access_login_attempt'));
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
        $lock = new RunnerLock($this->persistence);

        $first = $lock->acquire($now, 60);
        self::assertNotNull($first);
        self::assertNull($lock->acquire($now + 59, 60));
        self::assertSame(RunStatus::Locked, $this->scheduler($clock)->runDueWork(Trigger::Manual, TimeBudget::of($clock, 20))->status);

        // A runner that died leaves its lock; it expires.
        $second = $lock->acquire($now + 60, 60);
        self::assertNotNull($second);
        $lock->release($first);
        self::assertNull($lock->acquire($now + 61, 60), 'A stale holder cannot release the lock of its successor.');

        $lock->release($second);
        self::assertNotNull($lock->acquire($now + 61, 60));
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

    private function trigger(Clock $clock, Job $job, Trigger $trigger): RunStatus
    {
        return $this->scheduler($clock, $job)->runDueWork($trigger, TimeBudget::of($clock, 20))->status;
    }

    private function scheduler(Clock $clock, Job ...$jobs): Scheduler
    {
        return new Scheduler(
            $this->persistence,
            $clock,
            new NullLogger(),
            ConfigurationFixtures::paths('/code', $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE),
            array_values($jobs),
            [new ExpiringTable('access_session'), new ExpiringTable('access_login_attempt'), new ExpiringTable('core_log')],
        );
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

    public function run(TimeBudget $budget): JobResult
    {
        ++$this->runs;

        return $this->result ?? throw new \RuntimeException('The job failed.');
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
