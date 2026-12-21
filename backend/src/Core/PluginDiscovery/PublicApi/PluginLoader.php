<?php

declare(strict_types=1);

namespace Kcms\Core\PluginDiscovery\PublicApi;

use Composer\Semver\Semver;
use Kcms\Core\PluginDiscovery\Internal\PluginClassFiles;
use Kcms\PluginApi\Plugin;

/**
 * Discovers plugins (ADR 011): reads and validates the manifest of a
 * plugin directory, checks the plugin's requirements, and loads its entry
 * class. It is the only code that loads plugin code (ARCH-10); which
 * plugins to load is decided by the Packages feature.
 *
 * Requirements are Composer constraints (ADR 014): the PHP version, PHP
 * extensions, and the version of the plugin contract this core implements.
 */
final readonly class PluginLoader
{
    /**
     * The version of the plugin contract this core implements (ADR 011),
     * the version of packages/plugin-api-php. Any 0.x minor may break the
     * contract.
     */
    public const string CONTRACT_VERSION = '0.1.0';

    public const string MANIFEST_FILE = 'kcms-package.json';

    private \Closure $extensionLoaded;

    /**
     * @param null|\Closure(string): bool $extensionLoaded whether a PHP extension is loaded; extension_loaded() if null
     */
    public function __construct(
        private string $contractVersion = self::CONTRACT_VERSION,
        private string $phpVersion = PHP_VERSION,
        ?\Closure $extensionLoaded = null,
    ) {
        $this->extensionLoaded = $extensionLoaded ?? extension_loaded(...);
    }

    /**
     * The validated manifest of the plugin in the directory, whose
     * requirements this installation meets.
     *
     * @throws PluginRejected if the manifest is missing or invalid, or a requirement is not met
     */
    public function manifest(string $directory): PluginManifest
    {
        $manifest = PluginManifest::fromDirectory($directory, self::MANIFEST_FILE);
        $this->checkRequirements($manifest);

        return $manifest;
    }

    /**
     * @throws PluginRejected naming the first unmet requirement
     */
    public function checkRequirements(PluginManifest $manifest): void
    {
        if (!Semver::satisfies($this->contractVersion, $manifest->contractConstraint)) {
            throw new PluginRejected(sprintf(
                'The plugin "%s" requires the plugin contract %s; this KCMS implements %s.',
                $manifest->id,
                $manifest->contractConstraint,
                $this->contractVersion,
            ));
        }
        if (!Semver::satisfies($this->phpVersion, $manifest->phpConstraint)) {
            throw new PluginRejected(sprintf('The plugin "%s" requires PHP %s; this server runs %s.', $manifest->id, $manifest->phpConstraint, $this->phpVersion));
        }
        foreach ($manifest->extensions as $extension) {
            if (!($this->extensionLoaded)($extension)) {
                throw new PluginRejected(sprintf('The plugin "%s" requires the PHP extension %s.', $manifest->id, $extension));
            }
        }
    }

    /**
     * Makes the plugin's classes loadable and creates its entry class.
     *
     * @throws PluginRejected if the entry class is missing, is no Plugin, or fails to load or construct
     */
    public function load(PluginManifest $manifest): Plugin
    {
        if (!PluginClassFiles::register($manifest->namespace, $manifest->autoloadDirectory)) {
            throw new PluginRejected(sprintf('Another plugin directory already provides the classes of the plugin "%s".', $manifest->id));
        }

        try {
            if (!class_exists($manifest->entryClass)) {
                throw new PluginRejected(sprintf('The entry class of the plugin "%s" does not exist.', $manifest->id));
            }
            if (!is_subclass_of($manifest->entryClass, Plugin::class)) {
                throw new PluginRejected(sprintf('The entry class of the plugin "%s" does not implement %s.', $manifest->id, Plugin::class));
            }
            $class = new \ReflectionClass($manifest->entryClass);
            if (!$class->isInstantiable() || ($class->getConstructor()?->getNumberOfRequiredParameters() ?? 0) > 0) {
                throw new PluginRejected(sprintf('The entry class of the plugin "%s" cannot be created without arguments.', $manifest->id));
            }

            return $class->newInstance();
        } catch (PluginRejected $rejected) {
            throw $rejected;
        } catch (\Throwable $error) {
            throw new PluginRejected(sprintf('The entry class of the plugin "%s" failed to load.', $manifest->id), previous: $error);
        }
    }
}
