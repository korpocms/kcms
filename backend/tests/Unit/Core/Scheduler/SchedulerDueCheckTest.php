<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Scheduler;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Scheduler\Internal\Schedule;
use Kcms\Core\Scheduler\PublicApi\ExpiryJob;
use Kcms\Core\Scheduler\PublicApi\RunStatus;
use Kcms\Core\Scheduler\PublicApi\Scheduler;
use Kcms\Core\Scheduler\PublicApi\Trigger;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\TestCase;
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

    public function testTheDueCheckIsReadOncePerRequest(): void
    {
        $this->cache($this->now + 60);
        $scheduler = $this->scheduler();
        self::assertFalse($scheduler->isDue());

        $this->cache($this->now - 60);

        self::assertFalse($scheduler->isDue());
    }

    private function scheduler(): Scheduler
    {
        return new Scheduler(
            new Persistence(new DatabaseSettings('unreachable.invalid', 3306, 'kcms', 'kcms', ''), $this->temporary->path, false),
            $this->clock,
            new NullLogger(),
            new InstallationPaths('/code', $this->temporary->path, 'test'),
        );
    }

    private function cache(int $nextDueAt, ?string $jobs = null, ?int $cronSeenAt = null): void
    {
        new ConfigurationStore($this->temporary->path.'/tmp')->write('scheduler', [
            'nextDueAt' => $nextDueAt,
            'jobs' => $jobs ?? Schedule::fingerprint([ExpiryJob::ID => ExpiryJob::INTERVAL_SECONDS]),
            'cronSeenAt' => $cronSeenAt,
        ]);
    }
}
