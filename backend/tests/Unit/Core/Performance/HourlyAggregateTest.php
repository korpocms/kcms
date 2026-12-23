<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Performance;

use Kcms\Core\Performance\PublicApi\HourlyAggregate;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class HourlyAggregateTest extends TestCase
{
    public function testThePercentilesAreReadFromTheBuckets(): void
    {
        $aggregate = self::aggregate([0, 50, 50, 0, 0, 0, 0, 0, 0, 0], maxMs: 100);

        self::assertSame(50, $aggregate->p50());
        self::assertSame(95, $aggregate->p95());
    }

    public function testAnAggregateWithoutRequestsHasNoP95(): void
    {
        self::assertNull(self::aggregate(array_fill(0, 10, 0), maxMs: 0)->p95());
    }

    /**
     * @param list<int> $buckets
     */
    private static function aggregate(array $buckets, int $maxMs): HourlyAggregate
    {
        $requests = array_sum($buckets);

        return new HourlyAggregate(
            hour: new \DateTimeImmutable('2026-12-23 14:00:00', new \DateTimeZone('UTC')),
            operation: 'page',
            requests: $requests,
            status2xx: $requests,
            status3xx: 0,
            status4xx: 0,
            status5xx: 0,
            durationSumMs: 0,
            durationMaxMs: $maxMs,
            buckets: $buckets,
            databaseSumMs: 0,
            queriesSum: 0,
            memoryMaxKb: 0,
        );
    }
}
