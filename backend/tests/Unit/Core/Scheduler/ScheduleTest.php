<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Scheduler;

use Kcms\Core\Scheduler\Internal\JobState;
use Kcms\Core\Scheduler\Internal\RetryDelay;
use Kcms\Core\Scheduler\Internal\Schedule;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class ScheduleTest extends TestCase
{
    private const int NOW = 1_800_000_000;

    private const array INTERVALS = ['core.expiry' => 3600, 'packages.update-check' => 21_600, 'packages.update-run' => 60];

    public function testJobsThatNeverRanOrWhoseTimeHasComeAreDue(): void
    {
        $states = [
            'core.expiry' => new JobState('core.expiry', self::NOW),
            'packages.update-check' => new JobState('packages.update-check', self::NOW + 1),
        ];

        self::assertSame(['core.expiry', 'packages.update-run'], Schedule::dueJobIds(self::INTERVALS, $states, self::NOW));
    }

    public function testStatesOfJobsThatAreNoLongerRegisteredAreIgnored(): void
    {
        $states = ['plugin:gone.job' => new JobState('plugin:gone.job', self::NOW - 10)];

        self::assertSame([], Schedule::dueJobIds([], $states, self::NOW));
        self::assertSame(self::NOW + RetryDelay::MAX_SECONDS, Schedule::nextDueAt([], $states, self::NOW));
    }

    public function testTheNextDueTimeIsTheEarliestOfAllJobs(): void
    {
        $states = [
            'core.expiry' => new JobState('core.expiry', self::NOW + 3600),
            'packages.update-check' => new JobState('packages.update-check', self::NOW + 900),
            'packages.update-run' => new JobState('packages.update-run', self::NOW + 1800),
        ];

        self::assertSame(self::NOW + 900, Schedule::nextDueAt(self::INTERVALS, $states, self::NOW));
    }

    public function testAJobThatNeverRanOrIsOverdueMakesWorkDueNow(): void
    {
        $overdue = ['core.expiry' => new JobState('core.expiry', self::NOW - 600)];

        self::assertSame(self::NOW, Schedule::nextDueAt(['core.expiry' => 3600], $overdue, self::NOW));
        self::assertSame(self::NOW, Schedule::nextDueAt(self::INTERVALS, $overdue, self::NOW));
    }

    public function testTheFingerprintChangesWithTheJobsButNotWithTheirOrder(): void
    {
        $fingerprint = Schedule::fingerprint(self::INTERVALS);

        self::assertSame($fingerprint, Schedule::fingerprint(array_reverse(self::INTERVALS, true)));
        self::assertNotSame($fingerprint, Schedule::fingerprint(['core.expiry' => 3600]));
        self::assertNotSame($fingerprint, Schedule::fingerprint([...self::INTERVALS, 'core.expiry' => 60]));
    }
}
