<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Database\PublicApi\DatabaseSnapshot;
use Kcms\Core\Database\PublicApi\RestoreSnapshotFailure;
use Kcms\Core\Database\PublicApi\TablesFailure;
use Kcms\Core\Database\PublicApi\TakeSnapshotFailure;
use Kcms\Features\Packages\Domain\Ports\DatabaseBackup;

/**
 * The snapshot of the update window through core Database (ADR 018). A core
 * update covers every table but the log, which keeps the entries that
 * explain a failure (ADR 035), the scheduler's state and lock, which the
 * running update holds, and the sources and updates of this feature,
 * whose accepted index state and attempts must survive a restore.
 */
final readonly class SnapshotDatabaseBackup implements DatabaseBackup
{
    private const array EXCLUDED = [
        DatabaseLogSink::TABLE,
        'core_scheduler_job',
        'core_scheduler_lock',
        SqlSourceStore::TABLE,
        SqlUpdateStore::TABLE,
    ];

    public function __construct(private DatabaseSnapshot $snapshot) {}

    public function take(string $file): void
    {
        $failure = $this->snapshot->take($this->scope(), $file);
        if ($failure instanceof TakeSnapshotFailure) {
            // Transitional (ADR 037): Features/Packages is migrated in a later slice.
            throw new \RuntimeException(sprintf('Cannot take the snapshot %s: %s.', $file, $failure->name));
        }
    }

    public function restore(string $file): void
    {
        $failure = $this->snapshot->restore($file, $this->scope());
        if ($failure instanceof RestoreSnapshotFailure) {
            // Transitional (ADR 037): Features/Packages is migrated in a later slice.
            throw new \RuntimeException(sprintf('Cannot restore the snapshot %s: %s.', $file, $failure->name));
        }
    }

    /**
     * @return list<string>
     */
    private function scope(): array
    {
        $tables = $this->snapshot->tables();
        if ($tables instanceof TablesFailure) {
            // Transitional (ADR 037): Features/Packages is migrated in a later slice.
            throw new \RuntimeException(sprintf('Cannot list the tables: %s.', $tables->name));
        }

        return array_values(array_diff($tables, self::EXCLUDED));
    }
}
