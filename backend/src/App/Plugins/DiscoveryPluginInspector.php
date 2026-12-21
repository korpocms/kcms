<?php

declare(strict_types=1);

namespace Kcms\App\Plugins;

use Kcms\Core\PluginDiscovery\PublicApi\PluginLoader;
use Kcms\Core\PluginDiscovery\PublicApi\PluginRejected;
use Kcms\Features\Packages\Domain\Extensions\PluginDescription;
use Kcms\Features\Packages\Domain\Extensions\PluginInspectionFailed;
use Kcms\Features\Packages\Domain\Extensions\PluginInspector;

/**
 * Checks plugin directories for the Packages lifecycle with the core
 * plugin discovery: the manifest and the requirements, without loading
 * plugin code.
 */
final readonly class DiscoveryPluginInspector implements PluginInspector
{
    private PluginLoader $loader;

    public function __construct()
    {
        $this->loader = new PluginLoader();
    }

    public function inspect(string $directory): PluginDescription
    {
        try {
            $manifest = $this->loader->manifest($directory);
        } catch (PluginRejected $rejected) {
            throw new PluginInspectionFailed($rejected->getMessage(), 0, $rejected);
        }

        return new PluginDescription($manifest->id, $manifest->version, $manifest->migrationsNamespace, $manifest->migrationsDirectory);
    }
}
