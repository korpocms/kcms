<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Packages\Domain\Model\PluginRecord;
use Kcms\Features\Packages\Domain\Model\PluginState;
use Kcms\Features\Packages\Domain\Ports\PluginRegistry;

/**
 * The plugin rows of packages_installed, read and written with plain SQL.
 * Times are stored in UTC.
 */
final readonly class SqlPluginRegistry implements PluginRegistry
{
    public const string TABLE = 'packages_installed';

    private const string TYPE = 'plugin';

    private const string TIME_FORMAT = 'Y-m-d H:i:s';

    public function __construct(private Persistence $persistence) {}

    public function all(): array
    {
        return array_map(
            self::record(...),
            $this->persistence->fetchAll('SELECT * FROM '.self::TABLE.' WHERE type = ? ORDER BY id', [self::TYPE]),
        );
    }

    public function find(string $id): ?PluginRecord
    {
        $rows = $this->persistence->fetchAll('SELECT * FROM '.self::TABLE.' WHERE type = ? AND id = ?', [self::TYPE, $id]);

        return [] === $rows ? null : self::record($rows[0]);
    }

    public function save(PluginRecord $plugin): void
    {
        $this->persistence->executeStatement(
            'INSERT INTO '.self::TABLE.' (id, type, version, source_id, state, path, installed_at, failed_reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            .' ON DUPLICATE KEY UPDATE version = VALUES(version), source_id = VALUES(source_id), state = VALUES(state),'
            .' path = VALUES(path), installed_at = VALUES(installed_at), failed_reason = VALUES(failed_reason)',
            [
                $plugin->id,
                self::TYPE,
                $plugin->version,
                $plugin->sourceId,
                $plugin->state->value,
                $plugin->path,
                $plugin->installedAt->setTimezone(new \DateTimeZone('UTC'))->format(self::TIME_FORMAT),
                $plugin->failedReason,
            ],
        );
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function record(array $row): PluginRecord
    {
        $installedAt = \DateTimeImmutable::createFromFormat(self::TIME_FORMAT, self::string($row, 'installed_at'), new \DateTimeZone('UTC'));
        if (false === $installedAt) {
            throw new \UnexpectedValueException('Invalid installation time in '.self::TABLE.'.');
        }
        $failedReason = $row['failed_reason'] ?? null;

        return new PluginRecord(
            self::string($row, 'id'),
            self::string($row, 'version'),
            is_string($row['source_id'] ?? null) ? $row['source_id'] : null,
            PluginState::from(self::string($row, 'state')),
            self::string($row, 'path'),
            $installedAt,
            is_string($failedReason) ? $failedReason : null,
        );
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function string(array $row, string $column): string
    {
        return is_string($row[$column] ?? null) ? $row[$column] : throw new \UnexpectedValueException(sprintf('Invalid column %s in %s.', $column, self::TABLE));
    }
}
