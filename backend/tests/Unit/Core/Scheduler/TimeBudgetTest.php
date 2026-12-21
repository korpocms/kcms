<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Scheduler;

use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class TimeBudgetTest extends TestCase
{
    public function testABudgetIsExhaustedOnceItsTimeHasPassed(): void
    {
        $clock = new FrozenClock();
        $budget = TimeBudget::of($clock, 20);

        self::assertSame(20.0, $budget->remainingSeconds());
        $clock->advance(19);
        self::assertFalse($budget->isExhausted());
        $clock->advance(1);
        self::assertTrue($budget->isExhausted());
        $clock->advance(5);
        self::assertSame(0.0, $budget->remainingSeconds());
    }

    public function testWithoutAnExecutionTimeLimitTheFullBudgetIsAvailable(): void
    {
        self::assertSame(20.0, TimeBudget::forProcess(new FrozenClock(), 20, 0, 3.5)->remainingSeconds());
    }

    public function testTheBudgetEndsBeforeTheExecutionTimeLimit(): void
    {
        $clock = new FrozenClock();

        // 30 s limit, 2 s used by the request, 5 s safety margin.
        self::assertSame(23.0, TimeBudget::forProcess($clock, 60, 30, 2.0)->remainingSeconds());
        self::assertSame(20.0, TimeBudget::forProcess($clock, 20, 300, 2.0)->remainingSeconds());
        self::assertTrue(TimeBudget::forProcess($clock, 20, 30, 26.0)->isExhausted());
    }
}
