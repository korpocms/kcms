<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Database\PublicApi\DatabasePerformanceStore;
use Kcms\Core\Database\PublicApi\DatabaseSnapshot;
use Kcms\Core\Database\PublicApi\RestoreSnapshotFailure;
use Kcms\Core\Database\PublicApi\TablesFailure;
use Kcms\Core\Database\PublicApi\TakeSnapshotFailure;
use Kcms\Features\Packages\Domain\Ports\DatabaseBackup;
use Kcms\Features\Packages\Domain\Ports\RestoreBackupFailure;
use Kcms\Features\Packages\Domain\Ports\TakeBackupFailure;

/**
 * The snapshot of the update window through core Database (ADR 018). A core
 * update covers every table but the log, which keeps the entries that
 * explain a failure (ADR 035), the performance figures, which show what
 * the update changed (ADR 045), the scheduler's state and lock, which the
 * running update holds, and the sources and updates of this feature,
 * whose accepted index state and attempts must survive a restore.
 */
final readonly class SnapshotDatabaseBackup implements DatabaseBackup
{
    private const array EXCLUDED = [
        DatabaseLogSink::TABLE,
        DatabasePerformanceStore::HOURLY_TABLE,
        DatabasePerformanceStore::PEAK_TABLE,
        DatabasePerformanceStore::CHECK_TABLE,
        'core_scheduler_job',
        'core_scheduler_lock',
        SqlSourceStore::TABLE,
        SqlUpdateStore::TABLE,
    ];

    public function __construct(private DatabaseSnapshot $snapshot) {}

    #[\NoDiscard]
    public function take(string $file): ?TakeBackupFailure
    {
        $scope = $this->scope();
        if (null === $scope) {
            return TakeBackupFailure::TablesNotListed;
        }

        return match ($this->snapshot->take($scope, $file)) {
            null => null,
            TakeSnapshotFailure::FileNotOpened => TakeBackupFailure::FileNotOpened,
            TakeSnapshotFailure::FileNotWritten => TakeBackupFailure::FileNotWritten,
            TakeSnapshotFailure::InvalidTableName => TakeBackupFailure::InvalidTableName,
            TakeSnapshotFailure::DefinitionMissing => TakeBackupFailure::DefinitionMissing,
            TakeSnapshotFailure::UnexpectedColumnList => TakeBackupFailure::UnexpectedColumnList,
            TakeSnapshotFailure::ValueNotEncoded => TakeBackupFailure::ValueNotEncoded,
            TakeSnapshotFailure::DatabaseFailed => TakeBackupFailure::DatabaseFailed,
        };
    }

    #[\NoDiscard]
    public function restore(string $file): ?RestoreBackupFailure
    {
        $scope = $this->scope();
        if (null === $scope) {
            return RestoreBackupFailure::TablesNotListed;
        }

        return match ($this->snapshot->restore($file, $scope)) {
            null => null,
            RestoreSnapshotFailure::FileNotOpened => RestoreBackupFailure::FileNotOpened,
            RestoreSnapshotFailure::NotASnapshot => RestoreBackupFailure::NotASnapshot,
            RestoreSnapshotFailure::InvalidLine => RestoreBackupFailure::InvalidLine,
            RestoreSnapshotFailure::InvalidTableLine => RestoreBackupFailure::InvalidTableLine,
            RestoreSnapshotFailure::InvalidTableName => RestoreBackupFailure::InvalidTableName,
            RestoreSnapshotFailure::InvalidColumnName => RestoreBackupFailure::InvalidColumnName,
            RestoreSnapshotFailure::InvalidValue => RestoreBackupFailure::InvalidValue,
            RestoreSnapshotFailure::Incomplete => RestoreBackupFailure::Incomplete,
            RestoreSnapshotFailure::DatabaseFailed => RestoreBackupFailure::DatabaseFailed,
        };
    }

    /**
     * @return null|list<string> the tables in scope, null if the database did not list them, which core Database logs
     */
    private function scope(): ?array
    {
        $tables = $this->snapshot->tables();
        if ($tables instanceof TablesFailure) {
            return null;
        }

        return array_values(array_diff($tables, self::EXCLUDED));
    }
}
