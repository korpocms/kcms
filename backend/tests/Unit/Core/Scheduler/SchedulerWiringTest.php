<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Scheduler;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\Scheduler\Internal\ParseStoredTimeFailure;
use Kcms\Core\Scheduler\Internal\StoredTime;
use Kcms\Core\Scheduler\PublicApi\ExpiringTable;
use Kcms\Core\Scheduler\PublicApi\ExpiryJob;
use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\Scheduler;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * Wrong wiring of the scheduler is a bug in KCMS; stored times are data
 * that can be wrong.
 *
 * @internal
 *
 * @coversNothing
 */
final class SchedulerWiringTest extends TestCase
{
    #[DataProvider('invalidJobs')]
    public function testAnInvalidJobIsABug(string $id, int $interval): void
    {
        $this->expectException(Unrecoverable::class);

        $this->scheduler(new FixedJob($id, $interval));
    }

    /**
     * @return iterable<string, array{string, int}>
     */
    public static function invalidJobs(): iterable
    {
        yield 'upper-case ID' => ['Test.Job', 60];

        yield 'empty ID' => ['', 60];

        yield 'zero interval' => ['test.job', 0];
    }

    public function testAJobRegisteredTwiceIsABug(): void
    {
        $this->expectException(Unrecoverable::class);
        $this->expectExceptionMessage('"core.expiry" is registered twice');

        $this->scheduler(new FixedJob(ExpiryJob::ID, 60));
    }

    public function testAnExpiringTableWithAnInvalidNameIsABug(): void
    {
        $this->expectException(Unrecoverable::class);

        new ExpiringTable('access_session; DROP TABLE x');
    }

    public function testAStoredTimeParses(): void
    {
        self::assertSame(1_800_000_000, StoredTime::fromStored(StoredTime::toStored(1_800_000_000)));
    }

    public function testAMalformedStoredTimeIsAFailure(): void
    {
        self::assertSame(ParseStoredTimeFailure::Malformed, StoredTime::fromStored('yesterday'));
        self::assertSame(ParseStoredTimeFailure::Malformed, StoredTime::fromStored(null));
    }

    private function scheduler(Job $job): Scheduler
    {
        return new Scheduler(
            new Persistence(ConfigurationFixtures::database('unreachable.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), false),
            new FrozenClock(),
            new NullLogger(),
            ConfigurationFixtures::paths('/code', sys_get_temp_dir(), 'test'),
            [$job],
        );
    }
}

/**
 * A job with the given ID and interval that is always done.
 */
final readonly class FixedJob implements Job
{
    public function __construct(
        private string $id,
        private int $interval,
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
        return JobResult::Done;
    }
}
