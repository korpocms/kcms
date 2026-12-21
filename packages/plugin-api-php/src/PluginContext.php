<?php

declare(strict_types=1);

namespace Kcms\PluginApi;

use Psr\Log\LoggerInterface;

/**
 * The core services of one plugin, bound to its identity (ADR 011).
 */
interface PluginContext
{
    /**
     * The plugin's ID from its manifest, such as "example".
     */
    public function pluginId(): string;

    /**
     * A logger with the channel "plugin:<plugin-id>" (ADR 035). Write
     * fixed messages and put values into the context.
     */
    public function logger(): LoggerInterface;

    /**
     * The plugin's own directory in the persistent storage of the
     * installation (ADR 019). It exists when this method returns.
     */
    public function storageDirectory(): string;

    /**
     * Access to the plugin's own tables (ADR 008).
     */
    public function database(): PluginDatabase;

    /**
     * Whether the caller of this request holds the permission.
     */
    public function isGranted(string $permission): bool;

    /**
     * @throws PermissionDenied if the caller lacks the permission
     */
    public function requirePermission(string $permission): void;
}
