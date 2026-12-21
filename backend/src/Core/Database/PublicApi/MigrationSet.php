<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Kcms\Core\Configuration\PublicApi\InstallationPaths;

/**
 * The migrations of one owner with their own history table (ADR 007):
 * core_migrations for the core release, plugin_<id>_migrations for each
 * plugin.
 */
final readonly class MigrationSet
{
    public const string CORE_HISTORY_TABLE = 'core_migrations';

    public const string CORE_NAMESPACE = 'Kcms\Migrations\Core';

    /**
     * @param non-empty-string $historyTable
     */
    public function __construct(
        public string $historyTable,
        public string $namespace,
        public string $directory,
    ) {
        if (1 !== preg_match('/^[a-z][a-z0-9_]*$/', $historyTable) || strlen($historyTable) > 64) {
            throw new \InvalidArgumentException(sprintf('Invalid migration history table "%s".', $historyTable));
        }
        if (1 !== preg_match('/^[A-Za-z_][A-Za-z0-9_]*(\\\[A-Za-z_][A-Za-z0-9_]*)*$/', $namespace)) {
            throw new \InvalidArgumentException(sprintf('Invalid migration namespace "%s".', $namespace));
        }
    }

    /**
     * The migrations of a plugin, with the history table
     * plugin_<id>_migrations, hyphens of the ID replaced by underscores
     * (ADR 007, ADR 008).
     */
    public static function plugin(string $pluginId, string $namespace, string $directory): self
    {
        return new self('plugin_'.str_replace('-', '_', $pluginId).'_migrations', $namespace, $directory);
    }

    /**
     * The migrations of the core release: backend/migrations/Core of the
     * active code release, covering the tables of all core modules and
     * features, which ship together.
     */
    public static function core(InstallationPaths $paths): self
    {
        return new self(self::CORE_HISTORY_TABLE, self::CORE_NAMESPACE, $paths->backendDirectory().'/migrations/Core');
    }
}
