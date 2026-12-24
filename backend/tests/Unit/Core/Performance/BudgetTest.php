<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Performance;

use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class BudgetTest extends TestCase
{
    public function testADurationAboveTheBudgetExceedsIt(): void
    {
        self::assertFalse(Budget::of(300)->exceeds(300));
        self::assertTrue(Budget::of(300)->exceeds(301));
    }

    public function testTheDefaultIsOneSecond(): void
    {
        self::assertSame(1000, Budget::default()->ms);
        self::assertFalse(Budget::default()->exceeds(1000));
        self::assertTrue(Budget::default()->exceeds(1001));
    }

    public function testWithoutBudgetNothingExceedsIt(): void
    {
        self::assertNull(Budget::none()->ms);
        self::assertFalse(Budget::none()->exceeds(PHP_INT_MAX));
    }

    public function testABudgetIsPositive(): void
    {
        $this->expectException(Unrecoverable::class);

        Budget::of(0);
    }
}
