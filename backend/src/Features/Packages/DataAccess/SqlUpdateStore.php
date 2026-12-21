<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Packages\Domain\Model\IndexEntry;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Model\UpdateStep;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;

/**
 * The rows of packages_update, read and written with plain SQL. The index
 * entry and the progress are JSON columns; times are stored in UTC.
 */
final readonly class SqlUpdateStore implements UpdateStore
{
    public const string TABLE = 'packages_update';

    private const string TIME_FORMAT = 'Y-m-d H:i:s';

    public function __construct(private Persistence $persistence) {}

    public function ofPackage(string $packageId): array
    {
        return array_map(self::update(...), $this->fetchAll('SELECT * FROM '.self::TABLE.' WHERE package_id = ? ORDER BY created_at DESC', [$packageId]));
    }

    public function open(): array
    {
        $open = array_map(
            static fn (UpdateStatus $status): string => $status->value,
            array_values(array_filter(UpdateStatus::cases(), static fn (UpdateStatus $status): bool => $status->isOpen())),
        );

        // Open plugin updates of an earlier release are left alone: plugins are deferred.
        return array_map(
            self::update(...),
            $this->fetchAll(
                'SELECT * FROM '.self::TABLE.' WHERE package_type = ? AND status IN ('.implode(', ', array_fill(0, count($open), '?')).') ORDER BY created_at, id',
                [PackageType::Core->value, ...$open],
            ),
        );
    }

    public function find(string $id): ?PackageUpdate
    {
        $rows = $this->fetchAll('SELECT * FROM '.self::TABLE.' WHERE id = ?', [$id]);

        return [] === $rows ? null : self::update($rows[0]);
    }

    public function save(PackageUpdate $update, \DateTimeImmutable $now): void
    {
        $this->executeStatement(
            'INSERT INTO '.self::TABLE.' (id, package_id, package_type, from_version, to_version, source_id, entry, status, step, attempts, last_error, progress, step_started_at, retry_at, created_at, updated_at)'
            .' VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            .' ON DUPLICATE KEY UPDATE status = VALUES(status), step = VALUES(step), attempts = VALUES(attempts), last_error = VALUES(last_error),'
            .' progress = VALUES(progress), step_started_at = VALUES(step_started_at), retry_at = VALUES(retry_at), updated_at = VALUES(updated_at)',
            [
                $update->id,
                $update->packageId(),
                $update->type()->value,
                $update->fromVersion,
                $update->toVersion(),
                $update->sourceId,
                self::json(self::entryData($update->entry)),
                $update->status->value,
                $update->step->value,
                $update->attempts,
                $update->lastError,
                self::json($update->progress),
                self::time($update->stepStartedAt),
                self::time($update->retryAt),
                self::time($update->createdAt),
                self::time($now),
            ],
        );
    }

    public function claim(string $id, UpdateStatus $expected, UpdateStatus $next, \DateTimeImmutable $now): bool
    {
        return 1 === $this->executeStatement(
            'UPDATE '.self::TABLE.' SET status = ?, step_started_at = ?, updated_at = ? WHERE id = ? AND status = ?',
            [$next->value, self::time($now), self::time($now), $id, $expected->value],
        );
    }

    /**
     * @return array<string, mixed>
     */
    private static function entryData(IndexEntry $entry): array
    {
        return [
            'id' => $entry->id,
            'type' => $entry->type->value,
            'version' => $entry->version,
            'requires' => (object) $entry->requires,
            'provides' => $entry->providedContracts,
            'location' => $entry->location,
            'size' => $entry->size,
            'sha256' => $entry->sha256,
        ];
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function update(array $row): PackageUpdate
    {
        $entry = self::decode($row['entry'] ?? null);
        $requires = is_array($entry['requires'] ?? null) ? array_filter($entry['requires'], is_string(...)) : [];
        $provides = is_array($entry['provides'] ?? null) ? array_values(array_filter($entry['provides'], is_string(...))) : [];
        $progress = array_filter(self::decode($row['progress'] ?? null), is_string(...));

        return new PackageUpdate(
            self::string($row, 'id'),
            new IndexEntry(
                self::string($entry, 'id'),
                PackageType::from(self::string($entry, 'type')),
                self::string($entry, 'version'),
                array_combine(array_map(strval(...), array_keys($requires)), array_values($requires)),
                $provides,
                self::string($entry, 'location'),
                is_int($entry['size'] ?? null) ? $entry['size'] : throw self::invalid('entry'),
                self::string($entry, 'sha256'),
            ),
            self::string($row, 'from_version'),
            self::string($row, 'source_id'),
            UpdateStatus::from(self::string($row, 'status')),
            UpdateStep::from(self::string($row, 'step')),
            (int) self::scalar($row, 'attempts'),
            is_string($row['last_error'] ?? null) ? $row['last_error'] : null,
            array_combine(array_map(strval(...), array_keys($progress)), array_values($progress)),
            self::parseTime($row['step_started_at'] ?? null),
            self::parseTime($row['retry_at'] ?? null),
            self::parseTime($row['created_at'] ?? null) ?? throw self::invalid('created_at'),
        );
    }

    /**
     * @return array<mixed>
     */
    private static function decode(mixed $json): array
    {
        $value = is_string($json) ? json_decode($json, true) : null;

        return is_array($value) ? $value : throw self::invalid('JSON column');
    }

    private static function json(mixed $value): string
    {
        return json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }

    private static function time(?\DateTimeImmutable $time): ?string
    {
        return $time?->setTimezone(new \DateTimeZone('UTC'))->format(self::TIME_FORMAT);
    }

    private static function parseTime(mixed $value): ?\DateTimeImmutable
    {
        if (!is_string($value)) {
            return null;
        }

        return \DateTimeImmutable::createFromFormat(self::TIME_FORMAT, $value, new \DateTimeZone('UTC')) ?: throw self::invalid('time');
    }

    /**
     * @param array<mixed> $row
     */
    private static function string(array $row, string $column): string
    {
        return is_string($row[$column] ?? null) ? $row[$column] : throw self::invalid($column);
    }

    /**
     * @param array<mixed> $row
     */
    private static function scalar(array $row, string $column): int|string
    {
        $value = $row[$column] ?? null;

        return is_int($value) || is_string($value) ? $value : throw self::invalid($column);
    }

    private static function invalid(string $column): \UnexpectedValueException
    {
        return new \UnexpectedValueException(sprintf('Invalid %s in %s.', $column, self::TABLE));
    }

    /**
     * @param list<null|int|string> $parameters
     */
    private function executeStatement(string $sql, array $parameters = []): int
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            // Transitional (ADR 036): Features/Packages is migrated in a later slice.
            throw new \RuntimeException(sprintf('Database statement failed: SQLSTATE %s, error %d.', $affected->sqlState ?? 'unknown', $affected->errorCode));
        }

        return $affected;
    }

    /**
     * @param list<null|int|string> $parameters
     *
     * @return list<array<string, mixed>>
     */
    private function fetchAll(string $sql, array $parameters = []): array
    {
        $rows = $this->persistence->fetchAll($sql, $parameters);
        if ($rows instanceof FetchAllFailure) {
            // Transitional (ADR 036): Features/Packages is migrated in a later slice.
            throw new \RuntimeException(sprintf('Database query failed: SQLSTATE %s, error %d.', $rows->sqlState ?? 'unknown', $rows->errorCode));
        }

        return $rows;
    }
}
