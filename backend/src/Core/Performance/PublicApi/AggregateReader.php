<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

/**
 * Reads the stored performance figures (ADR 045): the hourly aggregates
 * and the peaks of parallel requests. Hours are UTC; a range includes
 * its start and excludes its end.
 */
interface AggregateReader
{
    /**
     * The format of the hour keys of peaks(): the start of the hour in
     * UTC, such as "2026-12-23 09:00:00".
     */
    public const string HOUR_KEY_FORMAT = 'Y-m-d H:i:s';

    /**
     * The aggregates of the hours in the range, ordered by hour, then by
     * operation key. An hour without requests has none.
     *
     * @return list<HourlyAggregate>|ReadAggregatesFailure
     */
    #[\NoDiscard]
    public function hours(\DateTimeImmutable $from, \DateTimeImmutable $to): array|ReadAggregatesFailure;

    /**
     * The most parallel requests per hour in the range, keyed by the
     * start of the hour in HOUR_KEY_FORMAT, in ascending order. An hour
     * that has no peak stored yet is missing.
     *
     * @return array<string, int>|ReadPeaksFailure
     */
    #[\NoDiscard]
    public function peaks(\DateTimeImmutable $from, \DateTimeImmutable $to): array|ReadPeaksFailure;
}
