<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

/**
 * The figures of one operation in one hour (UTC), summed over its
 * requests (ADR 045). An hour without requests has no aggregate.
 */
final readonly class HourlyAggregate
{
    /**
     * @param \DateTimeImmutable $hour          the start of the hour (UTC)
     * @param string             $operation     the operation key
     * @param int                $durationSumMs the summed total duration
     * @param int                $durationMaxMs the longest total duration
     * @param list<int>          $buckets       the request count per bucket of the Histogram
     * @param int                $databaseSumMs the summed database time
     * @param int                $queriesSum    the summed number of statements
     * @param int                $memoryMaxKb   the highest peak memory in KiB
     */
    public function __construct(
        public \DateTimeImmutable $hour,
        public string $operation,
        public int $requests,
        public int $status2xx,
        public int $status3xx,
        public int $status4xx,
        public int $status5xx,
        public int $durationSumMs,
        public int $durationMaxMs,
        public array $buckets,
        public int $databaseSumMs,
        public int $queriesSum,
        public int $memoryMaxKb,
    ) {}

    /**
     * The median of the total duration, read from the buckets.
     */
    public function p50(): ?int
    {
        return Histogram::percentile($this->buckets, 0.5, $this->durationMaxMs);
    }

    /**
     * The 95th percentile of the total duration, read from the buckets:
     * the figure that budgets are compared with.
     */
    public function p95(): ?int
    {
        return Histogram::percentile($this->buckets, 0.95, $this->durationMaxMs);
    }
}
