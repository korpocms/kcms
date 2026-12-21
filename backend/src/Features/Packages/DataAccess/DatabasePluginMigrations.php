<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Features\Packages\Domain\Ports\PluginMigrations;

/**
 * Runs plugin migrations through the core migration runner, each plugin
 * with its history table plugin_<id>_migrations, hyphens of the ID
 * replaced by underscores (ADR 007).
 */
final readonly class DatabasePluginMigrations implements PluginMigrations
{
    public function __construct(private MigrationRunner $runner) {}

    public function migrate(string $pluginId, string $namespace, string $directory): array
    {
        return $this->runner->migrate(new MigrationSet('plugin_'.str_replace('-', '_', $pluginId).'_migrations', $namespace, $directory));
    }
}
