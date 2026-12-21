<?php

declare(strict_types=1);

namespace Kcms\Core\PluginDiscovery\Internal;

/**
 * Loads plugin classes from their plugin directory (ADR 011). Each plugin
 * gets a PSR-4 autoloader for its own namespace "KcmsPlugin\<Name>\" and
 * nothing else, so a plugin cannot replace first-party classes or those
 * of another plugin. This is the only place that includes plugin files
 * (ARCH-10).
 */
final class PluginClassFiles
{
    private const string RELATIVE_CLASS = '/^[A-Za-z_][A-Za-z0-9_]*(\\\[A-Za-z_][A-Za-z0-9_]*)*$/D';

    /** @var array<string, string> the directory of each registered namespace */
    private static array $namespaces = [];

    private function __construct() {}

    /**
     * Makes the classes of a plugin namespace loadable from a directory.
     *
     * @param string $namespace with a trailing backslash, such as "KcmsPlugin\Example\"
     *
     * @return bool false if another directory already provides the namespace in this process
     */
    public static function register(string $namespace, string $directory): bool
    {
        if (isset(self::$namespaces[$namespace])) {
            return self::$namespaces[$namespace] === $directory;
        }
        self::$namespaces[$namespace] = $directory;

        spl_autoload_register(static function (string $class) use ($namespace, $directory): void {
            if (!str_starts_with($class, $namespace)) {
                return;
            }
            $relative = substr($class, strlen($namespace));
            if (1 !== preg_match(self::RELATIVE_CLASS, $relative)) {
                return;
            }
            $file = $directory.'/'.str_replace('\\', '/', $relative).'.php';
            if (is_file($file)) {
                require $file;
            }
        });

        return true;
    }
}
