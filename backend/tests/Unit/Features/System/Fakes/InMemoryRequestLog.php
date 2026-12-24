<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\System\Fakes;

use Kcms\Core\Logging\PublicApi\LogQuery;
use Kcms\Core\Logging\PublicApi\LogReader;
use Kcms\Core\Logging\PublicApi\StoredLogEntry;

/**
 * Request log entries in memory. It applies the time range, the keyset,
 * and the limit of a query, and records the queries it got.
 */
final class InMemoryRequestLog implements LogReader
{
    /** @var list<LogQuery> */
    public array $queries = [];

    /** @var list<StoredLogEntry> oldest first */
    private array $entries = [];

    /**
     * Adds a request entry, written when the request ended, or at the
     * given time.
     *
     * @param array<string, mixed> $context
     */
    public function add(array $context, ?\DateTimeImmutable $time = null): void
    {
        $startedAt = is_int($context['startedAt'] ?? null) ? $context['startedAt'] : 0;
        $durationMs = is_int($context['durationMs'] ?? null) ? $context['durationMs'] : 0;
        $time ??= \DateTimeImmutable::createFromTimestamp(intdiv($startedAt + $durationMs, 1000))->setTimezone(new \DateTimeZone('UTC'));
        $this->entries[] = new StoredLogEntry(
            count($this->entries) + 1,
            $time,
            'info',
            'request',
            'Request handled',
            $context,
            null,
            null,
            null,
            str_repeat('c', 32),
            $time->modify('+90 days'),
        );
    }

    public function read(LogQuery $query): array
    {
        $this->queries[] = $query;
        $matching = array_filter(
            array_reverse($this->entries),
            static fn (StoredLogEntry $entry): bool => (null === $query->before || $entry->id < $query->before)
                && (null === $query->from || $entry->time >= $query->from)
                && (null === $query->to || $entry->time < $query->to),
        );

        return array_slice(array_values($matching), 0, $query->limit);
    }

    public function channels(): array
    {
        return ['request'];
    }
}
