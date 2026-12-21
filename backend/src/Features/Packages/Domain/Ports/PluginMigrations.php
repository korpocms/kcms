<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * Runs the migrations of one plugin with its own history table,
 * plugin_<id>_migrations (ADR 007, ADR 008).
 */
interface PluginMigrations
{
    /**
     * @return list<string> the versions that ran
     */
    public function migrate(string $pluginId, string $namespace, string $directory): array;
}
