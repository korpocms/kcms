<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Performance;

use Kcms\Core\Performance\PublicApi\ParallelPeak;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class ParallelPeakTest extends TestCase
{
    public function testWithoutRequestsThePeakIsZero(): void
    {
        self::assertSame(0, ParallelPeak::of([], 0, 1000));
    }

    public function testOverlappingRequestsCountTogether(): void
    {
        self::assertSame(3, ParallelPeak::of([[0, 100], [50, 150], [60, 70], [120, 200], [300, 400]], 0, 1000));
    }

    public function testARequestThatEndsWhenAnotherStartsDoesNotOverlapIt(): void
    {
        self::assertSame(1, ParallelPeak::of([[0, 100], [100, 200], [200, 300]], 0, 1000));
    }

    public function testOnlyTheTimeInsideTheRangeCounts(): void
    {
        // Two requests overlap only before the range, two only after it.
        self::assertSame(1, ParallelPeak::of([[-200, -50], [-100, 10], [990, 1100], [1000, 1200]], 0, 1000));
        self::assertSame(0, ParallelPeak::of([[-200, 0], [1000, 1100]], 0, 1000));
    }

    public function testARequestOfZeroMillisecondsCountsForOneMillisecond(): void
    {
        self::assertSame(2, ParallelPeak::of([[10, 10], [0, 20]], 0, 1000));
        self::assertSame(1, ParallelPeak::of([[10, 10], [11, 11]], 0, 1000));
        self::assertSame(0, ParallelPeak::of([[-1, -1], [1000, 1000]], 0, 1000));
    }
}
