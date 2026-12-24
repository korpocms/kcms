<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Doctrine\DBAL\Exception as DbalException;
use Doctrine\DBAL\Exception\ConnectionException;
use Kcms\Core\Logging\PublicApi\LogQuery;
use Kcms\Core\Logging\PublicApi\LogReader;
use Kcms\Core\Logging\PublicApi\ReadLogChannelsFailure;
use Kcms\Core\Logging\PublicApi\ReadLogFailure;
use Kcms\Core\Logging\PublicApi\StoredLogEntry;

/**
 * Reads log entries from the table core_log (ADR 035), which
 * DatabaseLogSink writes. App/Composition passes it to the features that
 * show the log.
 */
final readonly class DatabaseLogReader implements LogReader
{
    /** DatabaseLogSink stores times in UTC in this form. */
    private const string TIME_FORMAT = 'Y-m-d H:i:s';

    public function __construct(private Persistence $persistence) {}

    #[\NoDiscard]
    public function read(LogQuery $query): array|ReadLogFailure
    {
        $conditions = ['level IN ('.implode(', ', array_fill(0, count($query->levels), '?')).')'];
        $parameters = $query->levels;
        if (null !== $query->channel) {
            $conditions[] = 'channel = ?';
            $parameters[] = $query->channel;
        }
        if (null !== $query->from) {
            $conditions[] = 'time >= ?';
            $parameters[] = self::utc($query->from);
        }
        if (null !== $query->to) {
            $conditions[] = 'time < ?';
            $parameters[] = self::utc($query->to);
        }
        if (null !== $query->correlation) {
            $conditions[] = 'correlation = ?';
            $parameters[] = $query->correlation;
        }
        if (null !== $query->before) {
            $conditions[] = 'id < ?';
            $parameters[] = $query->before;
        }
        // The limit is an integer, so it is safe in the SQL; as a bound
        // parameter the emulated prepares of PDO would quote it.
        $sql = sprintf(
            'SELECT id, time, level, channel, message, context, event, params, actor, correlation, expires_at FROM %s WHERE %s ORDER BY id DESC LIMIT %d',
            DatabaseLogSink::TABLE,
            implode(' AND ', $conditions),
            $query->limit,
        );

        try {
            $rows = $this->persistence->connection()->fetchAllAssociative($sql, $parameters);
        } catch (ConnectionException) {
            return ReadLogFailure::StoreUnreachable;
        } catch (DbalException) {
            return ReadLogFailure::QueryFailed;
        }

        $entries = [];
        foreach ($rows as $row) {
            $entry = self::entry($row);
            if (null === $entry) {
                return ReadLogFailure::EntryUnreadable;
            }
            $entries[] = $entry;
        }

        return $entries;
    }

    #[\NoDiscard]
    public function channels(): array|ReadLogChannelsFailure
    {
        try {
            $channels = $this->persistence->connection()->fetchFirstColumn(
                sprintf('SELECT DISTINCT channel FROM %s ORDER BY channel', DatabaseLogSink::TABLE),
            );
        } catch (ConnectionException) {
            return ReadLogChannelsFailure::StoreUnreachable;
        } catch (DbalException) {
            return ReadLogChannelsFailure::QueryFailed;
        }

        return array_map(static fn (mixed $channel): string => is_scalar($channel) ? (string) $channel : '', $channels);
    }

    private static function utc(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format(self::TIME_FORMAT);
    }

    /**
     * The entry of a row, or null if the stored values cannot be read
     * back.
     *
     * @param array<string, mixed> $row
     */
    private static function entry(array $row): ?StoredLogEntry
    {
        $id = $row['id'] ?? null;
        $time = self::time($row['time'] ?? null);
        $expiresAt = self::time($row['expires_at'] ?? null);
        $context = self::object($row['context'] ?? null);
        $storedParams = $row['params'] ?? null;
        $params = null === $storedParams ? null : self::object($storedParams);
        $event = $row['event'] ?? null;
        $actor = $row['actor'] ?? null;
        $level = $row['level'] ?? null;
        $channel = $row['channel'] ?? null;
        $message = $row['message'] ?? null;
        $correlation = $row['correlation'] ?? null;
        if (!is_numeric($id) || null === $time || null === $expiresAt || null === $context
            || (null !== $storedParams && null === $params)
            || (null !== $event && !is_string($event)) || (null !== $actor && !is_string($actor))
            || !is_string($level) || !is_string($channel) || !is_string($message) || !is_string($correlation)) {
            return null;
        }

        return new StoredLogEntry((int) $id, $time, $level, $channel, $message, $context, $event, $params, $actor, $correlation, $expiresAt);
    }

    private static function time(mixed $value): ?\DateTimeImmutable
    {
        if (!is_string($value)) {
            return null;
        }
        $time = \DateTimeImmutable::createFromFormat('!'.self::TIME_FORMAT, $value, new \DateTimeZone('UTC'));

        return false === $time ? null : $time;
    }

    /**
     * The JSON object of a column, or null if the column holds anything
     * else.
     *
     * @return null|array<string, mixed>
     */
    private static function object(mixed $value): ?array
    {
        if (!is_string($value)) {
            return null;
        }

        try {
            $decoded = json_decode($value, false, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return null;
        }
        if (!$decoded instanceof \stdClass) {
            return null;
        }
        $object = [];
        foreach (get_object_vars($decoded) as $key => $member) {
            $object[(string) $key] = self::plain($member);
        }

        return $object;
    }

    /**
     * The decoded JSON value with its objects as arrays.
     */
    private static function plain(mixed $value): mixed
    {
        if ($value instanceof \stdClass) {
            $value = get_object_vars($value);
        }

        return is_array($value) ? array_map(self::plain(...), $value) : $value;
    }
}
