<?php

declare(strict_types=1);

namespace Kcms\App\Plugins;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\PluginApi\PermissionDenied;
use Kcms\PluginApi\PluginContext;
use Kcms\PluginApi\PluginDatabase;
use Psr\Log\LoggerInterface;

/**
 * The plugin context of one plugin (ADR 011): core services bound to its
 * identity. The storage directory is created and the database handle
 * built only when the plugin asks for them.
 */
final class BoundPluginContext implements PluginContext
{
    private ?PluginDatabase $database = null;

    /**
     * @param string                           $storageDirectory the plugin's directory in the persistent storage (ADR 019)
     * @param \Closure(string): PluginDatabase $databaseFactory  builds the database handle for a table prefix
     */
    public function __construct(
        private readonly string $pluginId,
        private readonly LoggerInterface $logger,
        private readonly string $storageDirectory,
        private readonly \Closure $databaseFactory,
        private readonly Security $security,
    ) {}

    public function pluginId(): string
    {
        return $this->pluginId;
    }

    public function logger(): LoggerInterface
    {
        return $this->logger;
    }

    public function storageDirectory(): string
    {
        if (!is_dir($this->storageDirectory) && !mkdir($this->storageDirectory, 0o770, true) && !is_dir($this->storageDirectory)) {
            throw new \RuntimeException(sprintf('The storage directory of the plugin "%s" cannot be created.', $this->pluginId));
        }

        return $this->storageDirectory;
    }

    public function database(): PluginDatabase
    {
        return $this->database ??= ($this->databaseFactory)(self::tablePrefix($this->pluginId));
    }

    public function isGranted(string $permission): bool
    {
        return in_array($permission, $this->security->principal()->permissionNames, true);
    }

    public function requirePermission(string $permission): void
    {
        try {
            $this->security->require(new PluginPermission($permission, $permission, '', false));
        } catch (AuthorizationFailed $failed) {
            throw new PermissionDenied($failed->principalIsAnonymous);
        }
    }

    /**
     * The prefix of the plugin's tables (ADR 008): "plugin_<id>_" with the
     * hyphens of the ID replaced by underscores.
     */
    public static function tablePrefix(string $pluginId): string
    {
        return 'plugin_'.str_replace('-', '_', $pluginId).'_';
    }
}
