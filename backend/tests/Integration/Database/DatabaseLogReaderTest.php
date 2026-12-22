<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database;

use Kcms\Core\Database\PublicApi\DatabaseLogReader;
use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Logging\PublicApi\LogEntry;
use Kcms\Core\Logging\PublicApi\LogQuery;
use Kcms\Core\Logging\PublicApi\StoredLogEntry;

/**
 * Reads back what DatabaseLogSink wrote. The development database holds
 * other entries, so every test writes to channels of its own and filters
 * by them.
 *
 * @internal
 *
 * @coversNothing
 */
final class DatabaseLogReaderTest extends DatabaseTestCase
{
    private const string CHANNEL_PREFIX = 'test:log-reader:';

    private string $channel;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->channel = self::CHANNEL_PREFIX.bin2hex(random_bytes(8));
    }

    protected function tearDown(): void
    {
        $this->persistence->connection()->executeStatement('DELETE FROM core_log WHERE channel LIKE ?', [self::CHANNEL_PREFIX.'%']);
        parent::tearDown();
    }

    public function testPagesGoBackInTimeWithoutGapsOrDuplicates(): void
    {
        $this->write(array_map(fn (int $index): LogEntry => $this->entry('info', message: "Entry {$index}"), range(1, 7)));

        $messages = [];
        $before = null;
        $pages = 0;
        do {
            $page = $this->read($this->query('debug', before: $before, limit: 3));
            $messages = [...$messages, ...array_map(static fn (StoredLogEntry $entry): string => $entry->message, $page)];
            $before = [] === $page ? null : $page[array_key_last($page)]->id;
            ++$pages;
        } while (3 === count($page));

        self::assertSame(['Entry 7', 'Entry 6', 'Entry 5', 'Entry 4', 'Entry 3', 'Entry 2', 'Entry 1'], $messages);
        self::assertSame(3, $pages);
    }

    public function testTheMinimumLevelIncludesEveryMoreSevereLevel(): void
    {
        $this->write([$this->entry('debug'), $this->entry('info'), $this->entry('warning'), $this->entry('error'), $this->entry('emergency')]);

        self::assertSame(['emergency', 'error', 'warning'], $this->levels($this->read($this->query('warning'))));
        self::assertSame(['emergency'], $this->levels($this->read($this->query('emergency'))));
        self::assertSame(['emergency', 'error', 'warning', 'info', 'debug'], $this->levels($this->read($this->query('debug'))));
    }

    public function testEntriesAreFilteredByChannel(): void
    {
        $other = self::CHANNEL_PREFIX.'other-'.bin2hex(random_bytes(4));
        $this->write([$this->entry('info', message: 'Mine'), $this->entry('info', channel: $other, message: 'Other')]);

        self::assertSame(['Mine'], $this->messages($this->read($this->query('debug'))));
    }

    public function testEntriesAreFilteredByTimeFromInclusiveToExclusive(): void
    {
        $this->write([
            $this->entry('info', time: '2026-12-20T09:59:59+00:00', message: 'Before'),
            $this->entry('info', time: '2026-12-20T10:00:00+00:00', message: 'From'),
            $this->entry('info', time: '2026-12-20T11:59:59+00:00', message: 'Inside'),
            $this->entry('info', time: '2026-12-20T12:00:00+00:00', message: 'To'),
        ]);

        // The bounds are converted to UTC like the stored times.
        $entries = $this->read($this->query('debug', from: new \DateTimeImmutable('2026-12-20T11:00:00+01:00'), to: new \DateTimeImmutable('2026-12-20T12:00:00+00:00')));

        self::assertSame(['Inside', 'From'], $this->messages($entries));
    }

    public function testEntriesAreFilteredByCorrelation(): void
    {
        $correlation = bin2hex(random_bytes(16));
        $this->write([$this->entry('info', message: 'Same request', correlation: $correlation), $this->entry('info', message: 'Other request')]);

        $query = LogQuery::create('debug', null, null, null, $correlation, null, 10);
        self::assertInstanceOf(LogQuery::class, $query);

        self::assertSame(['Same request'], $this->messages($this->read($query)));
    }

    public function testEntriesAreReadBackAsWritten(): void
    {
        $this->write([new LogEntry(
            new \DateTimeImmutable('2026-12-22T11:30:00+01:00'),
            'notice',
            $this->channel,
            'Plugin enabled',
            ['plugin' => ['id' => 'gallery', 'version' => 2]],
            'plugin.enabled',
            ['pluginId' => 'gallery'],
            '3f1c2a9e-0000-4000-8000-000000000001',
            str_repeat('c', 32),
            new \DateTimeImmutable('2027-03-22T10:30:00+00:00'),
        ), $this->entry('info')]);

        [, $entry] = $this->read($this->query('debug'));

        self::assertSame('2026-12-22T10:30:00+00:00', $entry->time->format(\DATE_ATOM));
        self::assertSame(['notice', 'Plugin enabled', 'plugin.enabled', '3f1c2a9e-0000-4000-8000-000000000001', str_repeat('c', 32)], [$entry->level, $entry->message, $entry->event, $entry->actor, $entry->correlation]);
        self::assertEquals(['plugin' => ['id' => 'gallery', 'version' => 2]], $entry->context);
        self::assertSame(['pluginId' => 'gallery'], $entry->params);
        self::assertSame('2027-03-22T10:30:00+00:00', $entry->expiresAt->format(\DATE_ATOM));
    }

    public function testAnEntryWithoutEventHasNoParameters(): void
    {
        $this->write([$this->entry('info')]);

        [$entry] = $this->read($this->query('debug'));

        self::assertNull($entry->event);
        self::assertNull($entry->params);
        self::assertSame([], $entry->context);
    }

    public function testTheChannelsAreListedOnceAndSorted(): void
    {
        $second = self::CHANNEL_PREFIX.'zz-'.bin2hex(random_bytes(4));
        $this->write([$this->entry('info', channel: $second), $this->entry('info'), $this->entry('error')]);

        $channels = new DatabaseLogReader($this->persistence)->channels();

        self::assertIsList($channels);
        self::assertSame(array_values(array_unique($channels)), $channels);
        $sorted = $channels;
        sort($sorted, SORT_STRING);
        self::assertSame($sorted, $channels);
        self::assertSame([$this->channel, $second], array_values(array_filter($channels, fn (string $channel): bool => in_array($channel, [$this->channel, $second], true))));
    }

    /**
     * @param list<LogEntry> $entries
     */
    private function write(array $entries): void
    {
        self::assertNull(new DatabaseLogSink($this->persistence)->write($entries));
    }

    private function entry(string $level, ?string $channel = null, string $message = 'Something happened', string $time = '2026-12-22T10:00:00+00:00', ?string $correlation = null): LogEntry
    {
        return new LogEntry(
            new \DateTimeImmutable($time),
            $level,
            $channel ?? $this->channel,
            $message,
            [],
            null,
            [],
            null,
            $correlation ?? str_repeat('0', 32),
            new \DateTimeImmutable('2027-03-22T10:00:00+00:00'),
        );
    }

    private function query(string $minLevel, ?\DateTimeImmutable $from = null, ?\DateTimeImmutable $to = null, ?int $before = null, int $limit = 50): LogQuery
    {
        $query = LogQuery::create($minLevel, $this->channel, $from, $to, null, $before, $limit);
        self::assertInstanceOf(LogQuery::class, $query);

        return $query;
    }

    /**
     * @return list<StoredLogEntry>
     */
    private function read(LogQuery $query): array
    {
        $entries = new DatabaseLogReader($this->persistence)->read($query);
        self::assertIsList($entries);

        return $entries;
    }

    /**
     * @param list<StoredLogEntry> $entries
     *
     * @return list<string>
     */
    private function levels(array $entries): array
    {
        return array_map(static fn (StoredLogEntry $entry): string => $entry->level, $entries);
    }

    /**
     * @param list<StoredLogEntry> $entries
     *
     * @return list<string>
     */
    private function messages(array $entries): array
    {
        return array_map(static fn (StoredLogEntry $entry): string => $entry->message, $entries);
    }
}
