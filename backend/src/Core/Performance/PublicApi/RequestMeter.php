<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * Measures one request at a time (ADR 045): its duration from its start,
 * the statements sent to the database and their time, and the peak
 * memory. The kernel starts it before the handler and finishes it before
 * the response is sent.
 */
final class RequestMeter implements QueryTimer
{
    private ?RequestStart $start = null;

    private int $queries = 0;

    private int $databaseNanoseconds = 0;

    public function __construct(private readonly Clock $clock) {}

    /**
     * Starts a new measurement and forgets the statements counted before.
     */
    public function start(RequestStart $start): void
    {
        $this->start = $start;
        $this->queries = 0;
        $this->databaseNanoseconds = 0;
    }

    public function addQuery(int $nanoseconds): void
    {
        ++$this->queries;
        $this->databaseNanoseconds += max(0, $nanoseconds);
    }

    /**
     * The figures of the request from its start until now.
     *
     * @param string $operation the request's operation key
     */
    public function finish(string $operation, int $status): RequestMeasurement
    {
        if (null === $this->start) {
            throw new Unrecoverable('A request meter is started before it is finished.');
        }
        $startedAt = $this->start->unixSeconds;
        $now = (float) $this->clock->now()->format('U.u');

        return new RequestMeasurement(
            operation: $operation,
            status: $status,
            startedAtMs: (int) floor($startedAt * 1000),
            durationMs: max(0, (int) round(($now - $startedAt) * 1000)),
            databaseMs: (int) round($this->databaseNanoseconds / 1_000_000),
            queries: $this->queries,
            peakMemoryKb: intdiv(memory_get_peak_usage(true), 1024),
        );
    }
}
