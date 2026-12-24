<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

/**
 * The figures of one request (ADR 045). They hold no path, query text,
 * or other value of the request, only its operation key and numbers.
 */
final readonly class RequestMeasurement
{
    /**
     * @param string $operation    the operation key, such as "v1/omnisearch.query" or "page"
     * @param int    $startedAtMs  the start as Unix time in milliseconds
     * @param int    $durationMs   the time from the start until the measurement ended
     * @param int    $databaseMs   the summed time of all statements
     * @param int    $queries      the number of statements sent to the database
     * @param int    $peakMemoryKb the peak memory of the process in KiB
     */
    public function __construct(
        public string $operation,
        public int $status,
        public int $startedAtMs,
        public int $durationMs,
        public int $databaseMs,
        public int $queries,
        public int $peakMemoryKb,
    ) {}

    /**
     * The start of the hour (UTC) in which the request started: the hour
     * whose aggregate it belongs to.
     */
    public function hour(): \DateTimeImmutable
    {
        $hourStart = intdiv(intdiv($this->startedAtMs, 1000), 3600) * 3600;

        return \DateTimeImmutable::createFromTimestamp($hourStart)->setTimezone(new \DateTimeZone('UTC'));
    }

    /**
     * The first digit of the status: 2 for 2xx, up to 5 for 5xx.
     */
    public function statusClass(): int
    {
        return intdiv($this->status, 100);
    }

    /**
     * The figures for the context of the request log entry.
     *
     * @return array{startedAt: int, durationMs: int, databaseMs: int, queries: int, peakMemoryKb: int}
     */
    public function logContext(): array
    {
        return [
            'startedAt' => $this->startedAtMs,
            'durationMs' => $this->durationMs,
            'databaseMs' => $this->databaseMs,
            'queries' => $this->queries,
            'peakMemoryKb' => $this->peakMemoryKb,
        ];
    }
}
