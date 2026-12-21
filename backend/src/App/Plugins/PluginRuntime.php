<?php

declare(strict_types=1);

namespace Kcms\App\Plugins;

use Kcms\Core\PluginDiscovery\PublicApi\PluginLoader;
use Kcms\Core\PluginDiscovery\PublicApi\PluginManifest;
use Kcms\Core\PluginDiscovery\PublicApi\PluginRejected;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Packages\Domain\Extensions\PluginFrontend;
use Kcms\Features\Packages\Domain\Extensions\PluginFrontends;
use Kcms\Features\Packages\Domain\PublicApi\EnabledPlugin;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\PluginApi\PluginDatabase;
use Psr\Log\LoggerInterface;

/**
 * Loads the enabled plugins of this request and collects their
 * contributions (ADR 011): API operations, permissions, and navigation
 * entries, which app/Composition wires into the router and the permission
 * catalogue.
 *
 * Plugins register on first use, once per request. A plugin whose
 * manifest, requirements, entry class, or registration fails is logged
 * and marked failed; the request goes on with the other plugins
 * (ADR 001, ADR 011).
 */
final class PluginRuntime implements PluginFrontends
{
    /** @var null|array<string, array{PluginManifest, PluginContributions}> by plugin ID */
    private ?array $plugins = null;

    private readonly PluginLoader $loader;

    /**
     * @param \Closure(string): LoggerInterface $pluginLogger    the logger of a log channel, for "plugin:<id>"
     * @param string                            $storageRoot     the directory of the plugins' storage directories (ADR 019)
     * @param \Closure(string): PluginDatabase  $databaseFactory builds the database handle for a table prefix
     * @param list<string>                      $reservedIds     the prefixes of first-party permission names, which plugin IDs must differ from (ADR 027)
     */
    public function __construct(
        private readonly PackagesFacade $packages,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly \Closure $pluginLogger,
        private readonly string $storageRoot,
        private readonly \Closure $databaseFactory,
        private readonly array $reservedIds,
    ) {
        $this->loader = new PluginLoader();
    }

    /**
     * @return list<PluginOperation>
     */
    public function operations(): array
    {
        return array_merge(...array_values(array_map(static fn (array $plugin): array => $plugin[1]->operations, $this->plugins())));
    }

    /**
     * @return list<PluginPermission>
     */
    public function permissions(): array
    {
        return array_merge(...array_values(array_map(static fn (array $plugin): array => $plugin[1]->permissions, $this->plugins())));
    }

    /**
     * @return list<PluginPermission>
     */
    public function visitorGrantablePermissions(): array
    {
        return array_values(array_filter($this->permissions(), static fn (PluginPermission $permission): bool => $permission->visitorGrantable));
    }

    public function registeredPlugins(): array
    {
        $frontends = [];
        foreach ($this->plugins() as $id => [$manifest, $contributions]) {
            $frontends[] = new PluginFrontend(
                $id,
                $manifest->version,
                $manifest->contractConstraint,
                null === $manifest->frontendEntry ? null : sprintf('/app/plugins/%s/%s/%s', $id, rawurlencode($manifest->version), $manifest->frontendEntry),
                $contributions->navigation,
            );
        }

        return $frontends;
    }

    /**
     * @return array<string, array{PluginManifest, PluginContributions}>
     */
    private function plugins(): array
    {
        if (null === $this->plugins) {
            $this->plugins = [];
            foreach ($this->packages->enabledPlugins() as $plugin) {
                $loaded = $this->register($plugin);
                if (null !== $loaded) {
                    $this->plugins[$plugin->id] = $loaded;
                }
            }
            ksort($this->plugins, SORT_STRING);
        }

        return $this->plugins;
    }

    /**
     * @return null|array{PluginManifest, PluginContributions} null if the plugin failed
     */
    private function register(EnabledPlugin $plugin): ?array
    {
        try {
            $manifest = $this->loader->manifest($plugin->directory);
            if (in_array($manifest->id, $this->reservedIds, true)) {
                throw new PluginRejected(sprintf('The plugin ID "%s" is the name of a KCMS feature.', $manifest->id));
            }
            if ($manifest->id !== $plugin->id) {
                throw new PluginRejected(sprintf('The plugin directory holds the plugin "%s", not "%s".', $manifest->id, $plugin->id));
            }
            $entry = $this->loader->load($manifest);
            $registrar = new PluginRegistrar($manifest->id);
            $entry->register($registrar, new BoundPluginContext(
                $manifest->id,
                ($this->pluginLogger)('plugin:'.$manifest->id),
                $this->storageRoot.'/'.$manifest->id,
                $this->databaseFactory,
                $this->security,
            ));

            return [$manifest, $registrar->contributions($this->security)];
        } catch (\Throwable $error) {
            $this->logger->error('Plugin failed to register', ['plugin' => $plugin->id, 'exception' => $error]);
            $this->packages->reportPluginFailure($plugin->id, self::reason($error));

            return null;
        }
    }

    /**
     * A reason for administrators: the message of a rejection or an
     * invalid contribution, which the core wrote, and only the class of
     * other errors, whose messages may hold anything. The log has the
     * details.
     */
    private static function reason(\Throwable $error): string
    {
        return $error instanceof PluginRejected || $error instanceof \InvalidArgumentException
            ? $error->getMessage()
            : sprintf('Registering the plugin failed with %s; the log has the details.', $error::class);
    }
}
