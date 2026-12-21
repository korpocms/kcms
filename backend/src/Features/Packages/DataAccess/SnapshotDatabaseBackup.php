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
 * whose accepted index state and attempts must survive a restore. A plugin
 * update covers only the plugin's tables, plugin_<id>_* (ADR 008).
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

    public function take(?string $pluginId, string $file): void
    {
        $this->snapshot->take($this->scope($pluginId), $file);
    }

    public function restore(?string $pluginId, string $file): void
    {
        $this->snapshot->restore($file, $this->scope($pluginId));
    }

    /**
     * @return list<string>
     */
    private function scope(?string $pluginId): array
    {
        $tables = $this->snapshot->tables();
        if (null === $pluginId) {
            return array_values(array_diff($tables, self::EXCLUDED));
        }
        $prefix = 'plugin_'.str_replace('-', '_', $pluginId).'_';

        return array_values(array_filter($tables, static fn (string $table): bool => str_starts_with($table, $prefix)));
    }
}
