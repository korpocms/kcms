<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Performance;

use Kcms\Core\Performance\PublicApi\Histogram;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class HistogramTest extends TestCase
{
    public function testABucketHoldsTheDurationsUpToItsBound(): void
    {
        self::assertSame(0, Histogram::bucketOf(0));
        self::assertSame(0, Histogram::bucketOf(25));
        self::assertSame(1, Histogram::bucketOf(26));
        self::assertSame(6, Histogram::bucketOf(1000));
        self::assertSame(7, Histogram::bucketOf(1001));
        self::assertSame(8, Histogram::bucketOf(5000));
        self::assertSame(9, Histogram::bucketOf(5001), 'The top bucket is open.');
        self::assertSame(9, Histogram::bucketOf(600_000));
    }

    public function testThePercentileIsInterpolatedInsideItsBucket(): void
    {
        // 50 requests of 26-50 ms, 50 of 51-100 ms.
        $buckets = [0, 50, 50, 0, 0, 0, 0, 0, 0, 0];

        self::assertSame(50, Histogram::percentile($buckets, 0.5, 100));
        self::assertSame(95, Histogram::percentile($buckets, 0.95, 100));
        self::assertSame(55, Histogram::percentile($buckets, 0.55, 100));
    }

    public function testTheTopBucketReachesUpToTheLongestDuration(): void
    {
        $buckets = [0, 0, 0, 0, 0, 0, 0, 0, 0, 10];

        self::assertSame(8800, Histogram::percentile($buckets, 0.95, 9000));
    }

    public function testNoPercentileExceedsTheLongestDuration(): void
    {
        $buckets = [20, 0, 0, 0, 0, 0, 0, 0, 0, 0];

        self::assertSame(12, Histogram::percentile($buckets, 0.95, 12), 'Interpolation alone would give 24 ms.');
    }

    public function testWithoutRequestsThereIsNoPercentile(): void
    {
        self::assertNull(Histogram::percentile(array_fill(0, Histogram::BUCKETS, 0), 0.95, 0));
    }
}
