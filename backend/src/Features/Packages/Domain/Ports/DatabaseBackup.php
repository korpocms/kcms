<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The snapshot of the update window (ADR 018): all tables for a core
 * update, only the plugin's own tables for a plugin update, never the log,
 * the scheduler state, or the update state itself.
 */
interface DatabaseBackup
{
    /**
     * @param null|string $pluginId the plugin whose tables to cover; all tables if null
     */
    public function take(?string $pluginId, string $file): void;

    /**
     * Drops the tables in scope, including tables created since, and
     * restores those of the snapshot.
     *
     * @param null|string $pluginId the scope the snapshot was taken with
     */
    public function restore(?string $pluginId, string $file): void;
}
