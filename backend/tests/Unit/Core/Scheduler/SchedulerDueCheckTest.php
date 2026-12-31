<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Scheduler;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Scheduler\Internal\AcquireLockFailure;
use Kcms\Core\Scheduler\Internal\Schedule;
use Kcms\Core\Scheduler\Internal\WriteDueFileFailure;
use Kcms\Core\Scheduler\PublicApi\ExpiryJob;
use Kcms\Core\Scheduler\PublicApi\RunStatus;
use Kcms\Core\Scheduler\PublicApi\Scheduler;
use Kcms\Core\Scheduler\PublicApi\Trigger;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\TestCase;
use Psr\Log\AbstractLogger;
use Psr\Log\LoggerInterface;
use Psr\Log\NullLogger;

/**
 * The due check of request triggers, which reads only the cached due
 * time: the database is never connected here.
 *
 * @internal
 *
 * @coversNothing
 */
final class SchedulerDueCheckTest extends TestCase
{
    private TemporaryDirectory $temporary;

    private FrozenClock $clock;

    private int $now;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->clock = new FrozenClock();
        $this->now = $this->clock->now()->getTimestamp();
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testWorkIsDueWhileNothingIsKnown(): void
    {
        self::assertTrue($this->scheduler()->isDue());
    }

    public function testWorkIsDueOnceTheCachedTimeHasCome(): void
    {
        $this->cache($this->now + 1);
        self::assertFalse($this->scheduler()->isDue());

        $this->cache($this->now);
        self::assertTrue($this->scheduler()->isDue());
    }

    public function testACachedTimeForOtherJobsDoesNotApply(): void
    {
        $this->cache($this->now + 3600, jobs: Schedule::fingerprint(['packages.update-check' => 21_600]));

        self::assertTrue($this->scheduler()->isDue());
    }

    public function testAnUnreadableCacheMakesWorkDue(): void
    {
        mkdir($this->temporary->path.'/tmp', 0o700, true);
        file_put_contents($this->temporary->path.'/tmp/scheduler.php', '<?php return [');

        self::assertTrue($this->scheduler()->isDue());
    }

    public function testRequestTriggersBackOffWhileCronRuns(): void
    {
        $this->cache($this->now - 60, cronSeenAt: $this->now - Scheduler::CRON_BACKOFF_SECONDS + 1);
        self::assertFalse($this->scheduler()->isDue());
        self::assertSame(RunStatus::NotDue, $this->scheduler()->runDueWork(Trigger::Request)->status);

        $this->cache($this->now - 60, cronSeenAt: $this->now - Scheduler::CRON_BACKOFF_SECONDS);
        self::assertTrue($this->scheduler()->isDue());
    }

    public function testBegunWorkContinuesWhileCronRuns(): void
    {
        $this->cache($this->now, cronSeenAt: $this->now, moreWork: true);
        self::assertTrue($this->scheduler()->isDue());

        $this->cache($this->now + 1, cronSeenAt: $this->now, moreWork: true);
        self::assertFalse($this->scheduler()->isDue());
    }

    public function testARequestedJobMakesWorkDueAtOnce(): void
    {
        $this->cache($this->now + 60, cronSeenAt: $this->now);
        $this->scheduler()->runSoon(ExpiryJob::ID);

        self::assertTrue($this->scheduler()->isDue());
    }

    public function testAnUnwritableDueFileFailsTheCronRunAndIsLogged(): void
    {
        // A file where the tmp directory belongs: the due file cannot be written.
        mkdir($this->temporary->path, 0o700, true);
        file_put_contents($this->temporary->path.'/tmp', '');
        $log = new SchedulerRecordLogger();

        $report = $this->scheduler($log)->runDueWork(Trigger::Cron);

        self::assertSame(RunStatus::Failed, $report->status);
        self::assertSame([
            ['error', 'Scheduler run failed', ['trigger' => 'Cron', 'failure' => WriteDueFileFailure::DirectoryNotCreated]],
            ['error', 'Scheduler due time not written', ['failure' => WriteDueFileFailure::DirectoryNotCreated]],
        ], $log->records);
    }

    public function testAnUnreachableDatabaseFailsTheRun(): void
    {
        $log = new SchedulerRecordLogger();

        $report = $this->scheduler($log)->runDueWork(Trigger::Manual);

        self::assertSame(RunStatus::Failed, $report->status);
        self::assertContains(['error', 'Scheduler run failed', ['trigger' => 'Manual', 'failure' => AcquireLockFailure::DatabaseFailed]], $log->records);
        self::assertFalse($this->scheduler()->isDue(), 'Request triggers pause after a failure.');
    }

    public function testTheDueCheckIsReadOncePerRequest(): void
    {
        $this->cache($this->now + 60);
        $scheduler = $this->scheduler();
        self::assertFalse($scheduler->isDue());

        $this->cache($this->now - 60);

        self::assertFalse($scheduler->isDue());
    }

    private function scheduler(LoggerInterface $logger = new NullLogger()): Scheduler
    {
        return new Scheduler(
            new Persistence(ConfigurationFixtures::database('unreachable.invalid', 3306, 'kcms', 'kcms', ''), $this->temporary->path, false),
            $this->clock,
            $logger,
            ConfigurationFixtures::paths('/code', $this->temporary->path, 'test'),
        );
    }

    private function cache(int $nextDueAt, ?string $jobs = null, ?int $cronSeenAt = null, bool $moreWork = false): void
    {
        self::assertNull(new ConfigurationStore($this->temporary->path.'/tmp')->write('scheduler', [
            'nextDueAt' => $nextDueAt,
            'jobs' => $jobs ?? Schedule::fingerprint([ExpiryJob::ID => ExpiryJob::INTERVAL_SECONDS]),
            'cronSeenAt' => $cronSeenAt,
            'moreWork' => $moreWork,
        ]));
    }
}

/**
 * A logger that keeps every record.
 */
final class SchedulerRecordLogger extends AbstractLogger
{
    /** @var list<array{mixed, string, array<mixed>}> */
    public array $records = [];

    /**
     * @param array<mixed> $context
     */
    public function log(mixed $level, string|\Stringable $message, array $context = []): void
    {
        $this->records[] = [$level, (string) $message, $context];
    }
}
