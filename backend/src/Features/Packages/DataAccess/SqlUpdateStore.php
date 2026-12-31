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
use Kcms\Features\Packages\Domain\Ports\ClaimUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\FindUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\OpenUpdatesFailure;
use Kcms\Features\Packages\Domain\Ports\RequestUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\SaveUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\SupersedeUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\UpdatesOfPackageFailure;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;
use Psr\Log\LoggerInterface;

/**
 * The rows of packages_update, read and written with plain SQL. The index
 * entry and the progress are JSON columns; times are stored in UTC.
 *
 * A failed statement and a stored row that cannot be read are logged
 * here, with the details the failures leave out.
 */
final readonly class SqlUpdateStore implements UpdateStore
{
    public const string TABLE = 'packages_update';

    private const string TIME_FORMAT = 'Y-m-d H:i:s';

    private const int JSON_FLAGS = JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE;

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function ofPackage(string $packageId): array|UpdatesOfPackageFailure
    {
        $rows = $this->fetchAll('SELECT * FROM '.self::TABLE.' WHERE package_id = ? ORDER BY created_at DESC', [$packageId]);
        if (null === $rows) {
            return UpdatesOfPackageFailure::DatabaseFailed;
        }

        return $this->updates($rows) ?? UpdatesOfPackageFailure::CorruptRecord;
    }

    #[\NoDiscard]
    public function open(): array|OpenUpdatesFailure
    {
        $open = array_map(
            static fn (UpdateStatus $status): string => $status->value,
            array_values(array_filter(UpdateStatus::cases(), static fn (UpdateStatus $status): bool => $status->isOpen())),
        );

        // Open plugin updates of an earlier release are left alone: plugins are deferred.
        $rows = $this->fetchAll(
            'SELECT * FROM '.self::TABLE.' WHERE package_type = ? AND status IN ('.implode(', ', array_fill(0, count($open), '?')).') ORDER BY created_at, id',
            [PackageType::Core->value, ...$open],
        );
        if (null === $rows) {
            return OpenUpdatesFailure::DatabaseFailed;
        }

        return $this->updates($rows) ?? OpenUpdatesFailure::CorruptRecord;
    }

    #[\NoDiscard]
    public function find(string $id): FindUpdateFailure|PackageUpdate
    {
        $rows = $this->fetchAll('SELECT * FROM '.self::TABLE.' WHERE id = ?', [$id]);
        if (null === $rows) {
            return FindUpdateFailure::DatabaseFailed;
        }
        if ([] === $rows) {
            return FindUpdateFailure::NotFound;
        }

        $updates = $this->updates($rows);

        return null === $updates ? FindUpdateFailure::CorruptRecord : $updates[0];
    }

    #[\NoDiscard]
    public function save(PackageUpdate $update, \DateTimeImmutable $now): ?SaveUpdateFailure
    {
        try {
            $entry = json_encode(self::entryData($update->entry), self::JSON_FLAGS);
            $progress = json_encode($update->progress, self::JSON_FLAGS);
        } catch (\JsonException $error) {
            $this->logger->error('Update not saved', ['update' => $update->id, 'failure' => SaveUpdateFailure::NotEncodable, 'exception' => $error]);

            return SaveUpdateFailure::NotEncodable;
        }

        $affected = $this->persistence->executeStatement(
            'INSERT INTO '.self::TABLE.' (id, package_id, package_type, from_version, to_version, source_id, entry, status, step, attempts, last_error, progress, step_started_at, retry_at, created_at, updated_at)'
            .' VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            .' ON DUPLICATE KEY UPDATE from_version = VALUES(from_version), source_id = VALUES(source_id), entry = VALUES(entry), status = VALUES(status), step = VALUES(step), attempts = VALUES(attempts), last_error = VALUES(last_error),'
            .' progress = VALUES(progress), step_started_at = VALUES(step_started_at), retry_at = VALUES(retry_at), updated_at = VALUES(updated_at)',
            [
                $update->id,
                $update->packageId(),
                $update->type()->value,
                $update->fromVersion,
                $update->toVersion(),
                $update->sourceId,
                $entry,
                $update->status->value,
                $update->step->value,
                $update->attempts,
                $update->lastError,
                $progress,
                self::time($update->stepStartedAt),
                self::time($update->retryAt),
                self::time($update->createdAt),
                self::time($now),
            ],
        );
        if ($affected instanceof ExecuteStatementFailure) {
            $this->logger->error('Update not saved', ['update' => $update->id, 'failure' => $affected]);

            return SaveUpdateFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function claim(string $id, UpdateStatus $expected, UpdateStatus $next, \DateTimeImmutable $now): bool|ClaimUpdateFailure
    {
        $affected = $this->persistence->executeStatement(
            'UPDATE '.self::TABLE.' SET status = ?, step_started_at = ?, updated_at = ? WHERE id = ? AND status = ?',
            [$next->value, self::time($now), self::time($now), $id, $expected->value],
        );
        if ($affected instanceof ExecuteStatementFailure) {
            $this->logger->error('Update not claimed', ['update' => $id, 'failure' => $affected]);

            return ClaimUpdateFailure::DatabaseFailed;
        }

        return 1 === $affected;
    }

    #[\NoDiscard]
    public function request(string $id, \DateTimeImmutable $now): bool|RequestUpdateFailure
    {
        // Without a start time: a started step counts as interrupted.
        $affected = $this->persistence->executeStatement(
            'UPDATE '.self::TABLE.' SET status = ?, step_started_at = NULL, updated_at = ? WHERE id = ? AND status IN (?, ?)',
            [UpdateStatus::Requested->value, self::time($now), $id, UpdateStatus::Pending->value, UpdateStatus::Abandoned->value],
        );
        if ($affected instanceof ExecuteStatementFailure) {
            $this->logger->error('Update not requested', ['update' => $id, 'failure' => $affected]);

            return RequestUpdateFailure::DatabaseFailed;
        }

        return 1 === $affected;
    }

    #[\NoDiscard]
    public function supersede(string $id, \DateTimeImmutable $now): bool|SupersedeUpdateFailure
    {
        $affected = $this->persistence->executeStatement(
            'UPDATE '.self::TABLE.' SET status = ?, updated_at = ? WHERE id = ? AND status = ?',
            [UpdateStatus::Superseded->value, self::time($now), $id, UpdateStatus::Pending->value],
        );
        if ($affected instanceof ExecuteStatementFailure) {
            $this->logger->error('Update not superseded', ['update' => $id, 'failure' => $affected]);

            return SupersedeUpdateFailure::DatabaseFailed;
        }

        return 1 === $affected;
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
     * @param list<array<string, mixed>> $rows
     *
     * @return null|list<PackageUpdate> null if a row cannot be read, which is logged
     */
    private function updates(array $rows): ?array
    {
        $updates = [];
        foreach ($rows as $row) {
            $update = self::update($row);
            if (is_string($update)) {
                $this->logger->error('Stored update not read', ['update' => is_string($row['id'] ?? null) ? $row['id'] : null, 'column' => $update]);

                return null;
            }
            $updates[] = $update;
        }

        return $updates;
    }

    /**
     * @param array<string, mixed> $row
     *
     * @return PackageUpdate|string the update, or the column that is missing or invalid
     */
    private static function update(array $row): PackageUpdate|string
    {
        $entry = self::decode($row['entry'] ?? null);
        $progress = self::decode($row['progress'] ?? null);
        if (null === $entry) {
            return 'entry';
        }
        if (null === $progress) {
            return 'progress';
        }
        $requires = is_array($entry['requires'] ?? null) ? array_filter($entry['requires'], is_string(...)) : [];
        $provides = is_array($entry['provides'] ?? null) ? array_values(array_filter($entry['provides'], is_string(...))) : [];
        $progress = array_filter($progress, is_string(...));

        $strings = [];
        foreach (['id', 'from_version', 'source_id', 'status', 'step'] as $column) {
            $value = $row[$column] ?? null;
            if (!is_string($value)) {
                return $column;
            }
            $strings[$column] = $value;
        }
        foreach (['id', 'type', 'version', 'location', 'sha256'] as $field) {
            $value = $entry[$field] ?? null;
            if (!is_string($value)) {
                return 'entry';
            }
            $strings['entry.'.$field] = $value;
        }
        $type = PackageType::tryFrom($strings['entry.type']);
        $size = $entry['size'] ?? null;
        if (null === $type || !is_int($size)) {
            return 'entry';
        }
        $status = UpdateStatus::tryFrom($strings['status']);
        if (null === $status) {
            return 'status';
        }
        $step = UpdateStep::tryFrom($strings['step']);
        if (null === $step) {
            return 'step';
        }
        $attempts = $row['attempts'] ?? null;
        if (!is_int($attempts) && !is_string($attempts)) {
            return 'attempts';
        }
        $stepStartedAt = self::parseTime($row['step_started_at'] ?? null);
        $retryAt = self::parseTime($row['retry_at'] ?? null);
        $createdAt = self::parseTime($row['created_at'] ?? null);
        if (false === $stepStartedAt) {
            return 'step_started_at';
        }
        if (false === $retryAt) {
            return 'retry_at';
        }
        if (null === $createdAt || false === $createdAt) {
            return 'created_at';
        }
        $changedAt = self::parseTime($row['updated_at'] ?? null);
        if (null === $changedAt || false === $changedAt) {
            return 'updated_at';
        }

        return new PackageUpdate(
            $strings['id'],
            new IndexEntry(
                $strings['entry.id'],
                $type,
                $strings['entry.version'],
                array_combine(array_map(strval(...), array_keys($requires)), array_values($requires)),
                $provides,
                $strings['entry.location'],
                $size,
                $strings['entry.sha256'],
            ),
            $strings['from_version'],
            $strings['source_id'],
            $status,
            $step,
            (int) $attempts,
            is_string($row['last_error'] ?? null) ? $row['last_error'] : null,
            array_combine(array_map(strval(...), array_keys($progress)), array_values($progress)),
            $stepStartedAt,
            $retryAt,
            $createdAt,
            $changedAt,
        );
    }

    /**
     * @return null|array<mixed> null if the column holds no JSON object or array
     */
    private static function decode(mixed $json): ?array
    {
        $value = is_string($json) ? json_decode($json, true) : null;

        return is_array($value) ? $value : null;
    }

    private static function time(?\DateTimeImmutable $time): ?string
    {
        return $time?->setTimezone(new \DateTimeZone('UTC'))->format(self::TIME_FORMAT);
    }

    /**
     * @return null|\DateTimeImmutable|false null for no time, false for an invalid one
     */
    private static function parseTime(mixed $value): \DateTimeImmutable|false|null
    {
        if (null === $value) {
            return null;
        }

        return is_string($value) ? \DateTimeImmutable::createFromFormat(self::TIME_FORMAT, $value, new \DateTimeZone('UTC')) : false;
    }

    /**
     * @param list<null|int|string> $parameters
     *
     * @return null|list<array<string, mixed>> null if the query failed, which is logged
     */
    private function fetchAll(string $sql, array $parameters): ?array
    {
        $rows = $this->persistence->fetchAll($sql, $parameters);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Updates not read', ['failure' => $rows]);

            return null;
        }

        return $rows;
    }
}
