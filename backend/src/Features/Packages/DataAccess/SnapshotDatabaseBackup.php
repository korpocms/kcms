<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Database\PublicApi\DatabaseSnapshot;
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
        $this->snapshot->take($this->scope(), $file);
    }

    public function restore(string $file): void
    {
        $this->snapshot->restore($file, $this->scope());
    }

    /**
     * @return list<string>
     */
    private function scope(): array
    {
        return array_values(array_diff($this->snapshot->tables(), self::EXCLUDED));
    }
}
