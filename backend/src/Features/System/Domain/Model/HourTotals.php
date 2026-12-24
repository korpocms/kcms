<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Model;

/**
 * The figures of one hour, summed over all operations (ADR 045).
 */
final readonly class HourTotals
{
    /**
     * @param \DateTimeImmutable $hour         the start of the hour (UTC)
     * @param list<int>          $buckets      the requests per bucket of the duration histogram
     * @param null|int           $parallelPeak the most parallel requests; null while the hour is not checked
     */
    public function __construct(
        public \DateTimeImmutable $hour,
        public int $requests,
        public int $status2xx,
        public int $status3xx,
        public int $status4xx,
        public int $status5xx,
        public array $buckets,
        public int $durationSumMs,
        public ?int $parallelPeak,
    ) {}
}
