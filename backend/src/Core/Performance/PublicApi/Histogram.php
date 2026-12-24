<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

/**
 * The histogram of request durations in the hourly aggregates (ADR 045).
 * Its bounds are fixed, so the buckets of different hours and operations
 * add up. Bucket i holds the durations up to and including BOUNDS_MS[i];
 * the last bucket holds every duration above the highest bound.
 */
final class Histogram
{
    /** The upper bounds of the buckets in milliseconds, without the open top bucket. */
    public const array BOUNDS_MS = [25, 50, 100, 200, 300, 500, 1000, 2000, 5000];

    /** The number of buckets: one per bound and the open top bucket. */
    public const int BUCKETS = 10;

    /**
     * The index of the bucket that holds the duration.
     */
    public static function bucketOf(int $ms): int
    {
        foreach (self::BOUNDS_MS as $index => $bound) {
            if ($ms <= $bound) {
                return $index;
            }
        }

        return self::BUCKETS - 1;
    }

    /**
     * The percentile of the durations in the buckets, interpolated
     * linearly inside the bucket it falls into. The top bucket reaches up
     * to the longest duration, and no percentile exceeds it. Null without
     * any request.
     *
     * @param list<int> $buckets the count per bucket, BUCKETS of them
     * @param float     $p       the percentile as a fraction, such as 0.95
     * @param int       $maxMs   the longest duration in the buckets
     */
    public static function percentile(array $buckets, float $p, int $maxMs): ?int
    {
        $total = array_sum($buckets);
        if ($total <= 0) {
            return null;
        }
        $rank = max(0.0, min(1.0, $p)) * $total;
        $below = 0;
        foreach ($buckets as $index => $count) {
            if ($count <= 0 || $below + $count < $rank) {
                $below += max(0, $count);

                continue;
            }
            $lower = 0 === $index ? 0 : self::BOUNDS_MS[$index - 1];
            $upper = self::BOUNDS_MS[$index] ?? max($lower, $maxMs);
            $value = $lower + ($upper - $lower) * ($rank - $below) / $count;

            return min((int) round($value), $maxMs);
        }

        return $maxMs;
    }
}
