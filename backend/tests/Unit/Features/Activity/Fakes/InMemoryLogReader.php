<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Activity\Fakes;

use Kcms\Core\Logging\PublicApi\LogQuery;
use Kcms\Core\Logging\PublicApi\LogReader;
use Kcms\Core\Logging\PublicApi\ReadLogChannelsFailure;
use Kcms\Core\Logging\PublicApi\ReadLogFailure;
use Kcms\Core\Logging\PublicApi\StoredLogEntry;

/**
 * A log reader over entries in memory. It applies the keyset and the
 * limit of a query, not its filters, and records the queries it got.
 */
final class InMemoryLogReader implements LogReader
{
    /** @var list<LogQuery> */
    public array $queries = [];

    /**
     * @param list<StoredLogEntry> $entries oldest first
     */
    public function __construct(
        private readonly array $entries = [],
        private readonly ?ReadLogFailure $failure = null,
        private readonly ?ReadLogChannelsFailure $channelsFailure = null,
    ) {}

    /**
     * Entries with the ids 1 to count, one minute apart.
     *
     * @return list<StoredLogEntry>
     */
    public static function entries(int $count, string $level = 'warning'): array
    {
        return array_map(static fn (int $id): StoredLogEntry => new StoredLogEntry(
            $id,
            new \DateTimeImmutable('2026-12-22T10:00:00+00:00')->modify("+{$id} minutes"),
            $level,
            'http',
            'Request failed',
            ['operation' => 'v1/members.get'],
            null,
            null,
            0 === $id % 2 ? '3f1c2a9e-0000-4000-8000-000000000001' : null,
            str_repeat('c', 32),
            new \DateTimeImmutable('2027-03-22T10:00:00+00:00'),
        ), range(1, $count));
    }

    public function read(LogQuery $query): array|ReadLogFailure
    {
        $this->queries[] = $query;
        if (null !== $this->failure) {
            return $this->failure;
        }
        $matching = array_filter(
            array_reverse($this->entries),
            static fn (StoredLogEntry $entry): bool => null === $query->before || $entry->id < $query->before,
        );

        return array_slice(array_values($matching), 0, $query->limit);
    }

    public function channels(): array|ReadLogChannelsFailure
    {
        if (null !== $this->channelsFailure) {
            return $this->channelsFailure;
        }
        $channels = array_values(array_unique(array_map(static fn (StoredLogEntry $entry): string => $entry->channel, $this->entries)));
        sort($channels);

        return $channels;
    }
}
