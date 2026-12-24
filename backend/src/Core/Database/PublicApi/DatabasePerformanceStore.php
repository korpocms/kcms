<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Doctrine\DBAL\Exception as DbalException;
use Doctrine\DBAL\Exception\ConnectionException;
use Kcms\Core\Performance\PublicApi\AddAggregateFailure;
use Kcms\Core\Performance\PublicApi\AggregateReader;
use Kcms\Core\Performance\PublicApi\AggregateSink;
use Kcms\Core\Performance\PublicApi\CheckMarker;
use Kcms\Core\Performance\PublicApi\CheckStore;
use Kcms\Core\Performance\PublicApi\Histogram;
use Kcms\Core\Performance\PublicApi\HourlyAggregate;
use Kcms\Core\Performance\PublicApi\MarkCheckedFailure;
use Kcms\Core\Performance\PublicApi\ReadAggregatesFailure;
use Kcms\Core\Performance\PublicApi\ReadCheckMarkerFailure;
use Kcms\Core\Performance\PublicApi\ReadPeaksFailure;
use Kcms\Core\Performance\PublicApi\RequestMeasurement;
use Kcms\Core\Performance\PublicApi\SavePeakFailure;

/**
 * Stores the performance figures in the tables of ADR 045: one row per
 * hour (UTC) and operation key in performance_hourly, the peak of
 * parallel requests per hour in performance_peak, and the checked-hour
 * marker of the production check in the single row of
 * performance_check. App/Composition adds every request to it after the
 * response has been sent.
 */
final readonly class DatabasePerformanceStore implements AggregateSink, AggregateReader, CheckStore
{
    public const string HOURLY_TABLE = 'performance_hourly';

    public const string PEAK_TABLE = 'performance_peak';

    public const string CHECK_TABLE = 'performance_check';

    private const string TIME_FORMAT = 'Y-m-d H:i:s';

    /** The id of the single row of the check table. */
    private const int CHECK_ROW = 1;

    /** The bucket columns, in the order of the histogram's buckets. */
    private const array BUCKET_COLUMNS = ['bucket_25', 'bucket_50', 'bucket_100', 'bucket_200', 'bucket_300', 'bucket_500', 'bucket_1000', 'bucket_2000', 'bucket_5000', 'bucket_over'];

    /**
     * @param int $retentionDays how long the rows of an hour are kept
     */
    public function __construct(
        private Persistence $persistence,
        private int $retentionDays,
    ) {}

    /**
     * Adds the request with one INSERT … ON DUPLICATE KEY UPDATE, which
     * MariaDB and MySQL both support: the first request of an hour and
     * operation creates the row, every later one adds to it.
     */
    #[\NoDiscard]
    public function add(RequestMeasurement $measurement): ?AddAggregateFailure
    {
        $hour = $measurement->hour();
        // 1xx is never a final status, and a status outside 1xx-5xx is a
        // bug of a handler; both count to the nearest class.
        $statusClass = max(2, min(5, $measurement->statusClass()));
        $bucket = Histogram::bucketOf($measurement->durationMs);
        $values = [
            'hour' => $hour->format(self::TIME_FORMAT),
            'operation' => $measurement->operation,
            'status_2xx' => 2 === $statusClass ? 1 : 0,
            'status_3xx' => 3 === $statusClass ? 1 : 0,
            'status_4xx' => 4 === $statusClass ? 1 : 0,
            'status_5xx' => 5 === $statusClass ? 1 : 0,
            'duration_sum' => $measurement->durationMs,
            'duration_max' => $measurement->durationMs,
        ];
        foreach (self::BUCKET_COLUMNS as $index => $column) {
            $values[$column] = $bucket === $index ? 1 : 0;
        }
        $values += [
            'database_sum' => $measurement->databaseMs,
            'queries_sum' => $measurement->queries,
            'memory_max' => $measurement->peakMemoryKb,
            'expires_at' => $this->expiresAt($hour),
        ];

        $updates = ['requests = requests + 1'];
        foreach (array_keys($values) as $column) {
            $updates[] = match ($column) {
                'hour', 'operation' => null,
                'duration_max', 'memory_max' => sprintf('%1$s = GREATEST(%1$s, :%1$s)', $column),
                'expires_at' => 'expires_at = :expires_at',
                default => sprintf('%1$s = %1$s + :%1$s', $column),
            };
        }
        $sql = sprintf(
            'INSERT INTO %s (%s, requests) VALUES (%s, 1) ON DUPLICATE KEY UPDATE %s',
            self::HOURLY_TABLE,
            implode(', ', array_keys($values)),
            implode(', ', array_map(static fn (string $column): string => ':'.$column, array_keys($values))),
            implode(', ', array_filter($updates)),
        );

        $connection = $this->persistence->connection();

        try {
            // The figures are written outside the request's transactions,
            // as the log entries are. A transaction still open at this
            // point was abandoned; it is rolled back, never committed.
            while ($connection->isTransactionActive()) {
                $connection->rollBack();
            }
            $connection->executeStatement($sql, $values);
        } catch (ConnectionException) {
            return AddAggregateFailure::StoreUnreachable;
        } catch (DbalException) {
            return AddAggregateFailure::FiguresRefused;
        }

        return null;
    }

    #[\NoDiscard]
    public function hours(\DateTimeImmutable $from, \DateTimeImmutable $to): array|ReadAggregatesFailure
    {
        try {
            $rows = $this->persistence->connection()->fetchAllAssociative(
                sprintf('SELECT * FROM %s WHERE hour >= ? AND hour < ? ORDER BY hour, operation', self::HOURLY_TABLE),
                [self::utc($from), self::utc($to)],
            );
        } catch (ConnectionException) {
            return ReadAggregatesFailure::StoreUnreachable;
        } catch (DbalException) {
            return ReadAggregatesFailure::QueryFailed;
        }

        $aggregates = [];
        foreach ($rows as $row) {
            $aggregate = self::aggregate($row);
            if (null === $aggregate) {
                return ReadAggregatesFailure::RowUnreadable;
            }
            $aggregates[] = $aggregate;
        }

        return $aggregates;
    }

    #[\NoDiscard]
    public function peaks(\DateTimeImmutable $from, \DateTimeImmutable $to): array|ReadPeaksFailure
    {
        try {
            $rows = $this->persistence->connection()->fetchAllAssociative(
                sprintf('SELECT hour, parallel_max FROM %s WHERE hour >= ? AND hour < ? ORDER BY hour', self::PEAK_TABLE),
                [self::utc($from), self::utc($to)],
            );
        } catch (ConnectionException) {
            return ReadPeaksFailure::StoreUnreachable;
        } catch (DbalException) {
            return ReadPeaksFailure::QueryFailed;
        }

        $peaks = [];
        foreach ($rows as $row) {
            $hour = self::time($row['hour'] ?? null);
            $peak = self::count($row['parallel_max'] ?? null);
            if (null === $hour || null === $peak) {
                return ReadPeaksFailure::RowUnreadable;
            }
            $peaks[$hour->format(self::HOUR_KEY_FORMAT)] = $peak;
        }

        return $peaks;
    }

    #[\NoDiscard]
    public function checkedUntil(): CheckMarker|ReadCheckMarkerFailure
    {
        try {
            $value = $this->persistence->connection()->fetchOne(
                sprintf('SELECT checked_until FROM %s WHERE id = ?', self::CHECK_TABLE),
                [self::CHECK_ROW],
            );
        } catch (ConnectionException) {
            return ReadCheckMarkerFailure::StoreUnreachable;
        } catch (DbalException) {
            return ReadCheckMarkerFailure::QueryFailed;
        }
        if (false === $value) {
            return new CheckMarker(null);
        }
        $hour = self::time($value);

        return null === $hour ? ReadCheckMarkerFailure::MarkerUnreadable : new CheckMarker($hour);
    }

    #[\NoDiscard]
    public function savePeak(\DateTimeImmutable $hour, int $parallelMax): ?SavePeakFailure
    {
        try {
            $this->persistence->connection()->executeStatement(
                sprintf(
                    'INSERT INTO %s (hour, parallel_max, expires_at) VALUES (:hour, :parallel_max, :expires_at)'
                    .' ON DUPLICATE KEY UPDATE parallel_max = :parallel_max, expires_at = :expires_at',
                    self::PEAK_TABLE,
                ),
                [
                    'hour' => self::utc($hour),
                    // The column holds up to 65,535, far beyond any host's workers.
                    'parallel_max' => max(0, min(65_535, $parallelMax)),
                    'expires_at' => $this->expiresAt($hour),
                ],
            );
        } catch (ConnectionException) {
            return SavePeakFailure::StoreUnreachable;
        } catch (DbalException) {
            return SavePeakFailure::PeakRefused;
        }

        return null;
    }

    #[\NoDiscard]
    public function markChecked(\DateTimeImmutable $hour): ?MarkCheckedFailure
    {
        try {
            $this->persistence->connection()->executeStatement(
                sprintf(
                    'INSERT INTO %s (id, checked_until) VALUES (:id, :hour) ON DUPLICATE KEY UPDATE checked_until = :hour',
                    self::CHECK_TABLE,
                ),
                ['id' => self::CHECK_ROW, 'hour' => self::utc($hour)],
            );
        } catch (ConnectionException) {
            return MarkCheckedFailure::StoreUnreachable;
        } catch (DbalException) {
            return MarkCheckedFailure::MarkerRefused;
        }

        return null;
    }

    /**
     * When the rows of the hour expire.
     */
    private function expiresAt(\DateTimeImmutable $hour): string
    {
        // UTC has no daylight saving time, so a day is 86,400 seconds.
        return gmdate(self::TIME_FORMAT, $hour->getTimestamp() + $this->retentionDays * 86_400);
    }

    private static function utc(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format(self::TIME_FORMAT);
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
     * A non-negative whole number of a column, which the driver may
     * return as an integer or a string.
     */
    private static function count(mixed $value): ?int
    {
        if (is_int($value)) {
            return $value >= 0 ? $value : null;
        }

        return is_string($value) && ctype_digit($value) ? (int) $value : null;
    }

    /**
     * The aggregate of a row, or null if the stored values cannot be read
     * back.
     *
     * @param array<string, mixed> $row
     */
    private static function aggregate(array $row): ?HourlyAggregate
    {
        $hour = self::time($row['hour'] ?? null);
        $operation = $row['operation'] ?? null;
        $requests = self::count($row['requests'] ?? null);
        $status2xx = self::count($row['status_2xx'] ?? null);
        $status3xx = self::count($row['status_3xx'] ?? null);
        $status4xx = self::count($row['status_4xx'] ?? null);
        $status5xx = self::count($row['status_5xx'] ?? null);
        $durationSum = self::count($row['duration_sum'] ?? null);
        $durationMax = self::count($row['duration_max'] ?? null);
        $databaseSum = self::count($row['database_sum'] ?? null);
        $queriesSum = self::count($row['queries_sum'] ?? null);
        $memoryMax = self::count($row['memory_max'] ?? null);
        $buckets = [];
        foreach (self::BUCKET_COLUMNS as $column) {
            $bucket = self::count($row[$column] ?? null);
            if (null === $bucket) {
                return null;
            }
            $buckets[] = $bucket;
        }
        if (null === $hour || !is_string($operation) || null === $requests
            || null === $status2xx || null === $status3xx || null === $status4xx || null === $status5xx
            || null === $durationSum || null === $durationMax || null === $databaseSum || null === $queriesSum || null === $memoryMax) {
            return null;
        }

        return new HourlyAggregate($hour, $operation, $requests, $status2xx, $status3xx, $status4xx, $status5xx, $durationSum, $durationMax, $buckets, $databaseSum, $queriesSum, $memoryMax);
    }
}
