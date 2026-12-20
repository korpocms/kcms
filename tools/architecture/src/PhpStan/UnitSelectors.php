<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

use Kcms\Tools\Architecture\AllowList\Graph;
use Kcms\Tools\Architecture\AllowList\UnitDefinition;
use PHPat\Selector\Selector;
use PHPat\Selector\SelectorInterface;

/**
 * PHPat selectors for the scopes that namespace restrictions name: the
 * classes of a unit or core module as declared in the allow-list, the
 * packages, and the classes declared below the source root. A unit or
 * module the allow-list does not declare is an error, so renaming one
 * there cannot silently empty a rule.
 */
final class UnitSelectors
{
    private const string FEATURE = '{feature}';
    private const string CORE = '{core}';

    private function __construct() {}

    /**
     * Classes declared in files below the source root.
     */
    public static function sourceFiles(string $sourceRoot): SelectorInterface
    {
        $root = realpath($sourceRoot);
        if (false === $root || !is_dir($root)) {
            throw new \InvalidArgumentException(sprintf('Source root "%s" is not a directory.', $sourceRoot));
        }

        return Selector::withFilepath('#^'.preg_quote($root.'/', '#').'#', true);
    }

    /**
     * Classes of a unit in every feature, or in one core module for core
     * units, including the units nested inside it.
     */
    public static function unit(Graph $graph, string $unitId, ?string $coreModule = null): SelectorInterface
    {
        foreach ($graph->units() as $unit) {
            if ($unit->id !== $unitId) {
                continue;
            }
            $hasCore = in_array(self::CORE, $unit->segments(), true);
            if ($hasCore !== (null !== $coreModule)) {
                throw new \InvalidArgumentException(sprintf('Unit "%s" needs a core module exactly if its path contains %s.', $unitId, self::CORE));
            }
            if (null !== $coreModule && !isset($graph->coreModules()[$coreModule])) {
                throw new \InvalidArgumentException(sprintf('Core module "%s" is not declared.', $coreModule));
            }

            $segments = array_map(
                static fn (string $segment): string => match ($segment) {
                    self::FEATURE => '[^\\\]+',
                    self::CORE => preg_quote((string) $coreModule, '/'),
                    default => preg_quote($segment, '/'),
                },
                $unit->segments(),
            );
            $pattern = preg_quote(self::projectNamespace($graph), '/').'\\\\'.implode('\\\\', $segments);

            return Selector::inNamespace('/^'.$pattern.($unit->direct ? '$' : '(\\\|$)').'/', true);
        }

        throw new \InvalidArgumentException(sprintf('Unit "%s" is not declared.', $unitId));
    }

    /**
     * Classes of every unit of a core module.
     */
    public static function coreModule(Graph $graph, string $module): SelectorInterface
    {
        $units = array_filter($graph->units(), static fn (UnitDefinition $unit): bool => in_array(self::CORE, $unit->segments(), true));

        return Selector::AnyOf(...array_map(
            static fn (UnitDefinition $unit): SelectorInterface => self::unit($graph, $unit->id, $module),
            array_values($units),
        ));
    }

    /**
     * Classes of every package that has a PHP namespace.
     */
    public static function packages(Graph $graph): SelectorInterface
    {
        return self::namespaces(...self::packageNamespaces($graph));
    }

    /**
     * @return list<string>
     */
    public static function packageNamespaces(Graph $graph): array
    {
        $namespaces = [];
        foreach ($graph->packages() as $package) {
            $namespace = trim($package->namespace ?? '', '\\');
            if ('' !== $namespace) {
                $namespaces[] = $namespace;
            }
        }
        if ([] === $namespaces) {
            throw new \InvalidArgumentException('The graph declares no package with a PHP namespace.');
        }

        return $namespaces;
    }

    /**
     * Classes in any of the namespaces or their sub-namespaces.
     */
    public static function namespaces(string ...$namespaces): SelectorInterface
    {
        if ([] === $namespaces) {
            throw new \InvalidArgumentException('At least one namespace is needed.');
        }

        return Selector::AnyOf(...array_map(
            static function (string $namespace): SelectorInterface {
                if ('' === $namespace) {
                    throw new \InvalidArgumentException('A namespace must not be empty.');
                }

                return Selector::inNamespace($namespace);
            },
            array_values($namespaces),
        ));
    }

    public static function projectNamespace(Graph $graph): string
    {
        $namespace = trim($graph->namespace() ?? '', '\\');
        if ('' === $namespace) {
            throw new \InvalidArgumentException('The graph has no namespace.');
        }

        return $namespace;
    }
}
