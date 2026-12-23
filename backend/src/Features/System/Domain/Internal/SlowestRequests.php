<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Internal;

use Kcms\Core\Logging\PublicApi\CreateLogQueryFailure;
use Kcms\Core\Logging\PublicApi\LogQuery;
use Kcms\Core\Logging\PublicApi\LogReader;
use Kcms\Core\Logging\PublicApi\ReadLogFailure;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\System\Domain\Model\SlowEntry;
use Psr\Log\LoggerInterface;

/**
 * Finds the slowest requests of a range in the request log (ADR 045):
 * the request log entry of a request over its budget is a warning, so
 * the newest NEWEST warning entries on the channel "request" are read,
 * and the LIMIT slowest of them are kept.
 */
final readonly class SlowestRequests
{
    /** The most entries read, newest first. */
    public const int NEWEST = 1000;

    /** The entries kept, the slowest first. */
    public const int LIMIT = 20;

    private const int PAGE_SIZE = 250;

    public function __construct(
        private LogReader $log,
        private LoggerInterface $logger,
    ) {}

    /**
     * @param bool $showsCorrelation whether the entries keep their correlation ID
     *
     * @return list<SlowEntry>|ReadSlowestFailure
     */
    #[\NoDiscard]
    public function read(\DateTimeImmutable $from, \DateTimeImmutable $to, bool $showsCorrelation): array|ReadSlowestFailure
    {
        $slow = [];
        $read = 0;
        $before = null;
        do {
            $limit = min(self::PAGE_SIZE, self::NEWEST - $read);
            $query = LogQuery::create('warning', 'request', $from, $to, null, $before, $limit);
            if ($query instanceof CreateLogQueryFailure) {
                throw new Unrecoverable("warning is a PSR-3 level and the page size is positive, but the query was refused as {$query->name}");
            }
            $entries = $this->log->read($query);
            if ($entries instanceof ReadLogFailure) {
                $this->logger->error('Slowest requests not read', ['failure' => $entries]);

                return ReadSlowestFailure::LogUnreadable;
            }
            foreach ($entries as $entry) {
                $before = $entry->id;
                $operation = $entry->context['operation'] ?? null;
                $durationMs = $entry->context['durationMs'] ?? null;
                $databaseMs = $entry->context['databaseMs'] ?? null;
                $queries = $entry->context['queries'] ?? null;
                $status = $entry->context['status'] ?? null;
                if (is_string($operation) && is_int($durationMs) && is_int($databaseMs) && is_int($queries) && is_int($status)) {
                    $slow[] = new SlowEntry($entry->time, $operation, $durationMs, $databaseMs, $queries, $status, $showsCorrelation ? $entry->correlation : null);
                }
            }
            $read += count($entries);
        } while ($limit === count($entries) && $read < self::NEWEST);
        usort($slow, static fn (SlowEntry $a, SlowEntry $b): int => [$b->durationMs, $b->time] <=> [$a->durationMs, $a->time]);

        return array_slice($slow, 0, self::LIMIT);
    }
}
