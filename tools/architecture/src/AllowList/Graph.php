<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * The module graph of one runtime as declared in the allow-list.
 */
final readonly class Graph
{
    private const string LAYER_SELECTOR = 'core:layer:';
    private const string CORE_SELECTOR = 'core:';
    private const array UNIT_SELECTORS = ['feature:', 'app:', 'design-system:'];
    private const string PACKAGE_SELECTOR = 'package:';

    /**
     * @param list<UnitDefinition>             $units
     * @param array<string, CoreModule>        $coreModules
     * @param array<string, PackageDefinition> $packages
     * @param array<string, list<string>>      $allow
     */
    public function __construct(
        private string $root,
        private ?string $namespace,
        private array $units,
        private array $coreModules,
        private array $packages,
        private array $allow,
    ) {
        if ('' === $root) {
            throw new \InvalidArgumentException('Graph root must not be empty.');
        }
        $unitIds = array_map(static fn (UnitDefinition $unit): string => $unit->id, $units);
        if (count($unitIds) !== count(array_unique($unitIds))) {
            throw new \InvalidArgumentException('Unit IDs must be unique.');
        }
        foreach (array_keys($allow) as $unitId) {
            if (!in_array($unitId, $unitIds, true)) {
                throw new \InvalidArgumentException(sprintf('Allow-list entry "%s" is not a declared unit.', $unitId));
            }
        }
    }

    public function root(): string
    {
        return $this->root;
    }

    public function namespace(): ?string
    {
        return $this->namespace;
    }

    /**
     * @return list<UnitDefinition>
     */
    public function units(): array
    {
        return $this->units;
    }

    /**
     * @return array<string, CoreModule>
     */
    public function coreModules(): array
    {
        return $this->coreModules;
    }

    /**
     * @return array<string, PackageDefinition>
     */
    public function packages(): array
    {
        return $this->packages;
    }

    /**
     * The raw selectors a unit may depend on, as written in "allow".
     *
     * @return list<string>
     */
    public function allowedSelectors(string $unitId): array
    {
        return $this->allow[$unitId] ?? [];
    }

    /**
     * Whether "allow" has an entry for the unit, even an empty one. Core
     * units have none: their dependencies come from the core modules.
     */
    public function hasAllowEntry(string $unitId): bool
    {
        return isset($this->allow[$unitId]);
    }

    /**
     * The declared dependencies as an abstract graph for cycle detection.
     * Features collapse into their units; each core module is split into a
     * public API node and an internal node.
     *
     * @return list<array{from: string, to: string}>
     */
    public function expandedEdges(): array
    {
        $edges = [];
        foreach ($this->allow as $from => $selectors) {
            foreach ($selectors as $selector) {
                foreach ($this->selectorTargets($from, $selector) as $to) {
                    $edges[$from."\0".$to] = ['from' => $from, 'to' => $to];
                }
            }
        }

        foreach ($this->coreModules as $name => $module) {
            $publicApi = self::corePublicApiNode($name);
            $internal = self::coreInternalNode($name);
            $edges[$publicApi."\0".$internal] = ['from' => $publicApi, 'to' => $internal];

            $targets = [];
            foreach ($module->uses as $used) {
                if (!isset($this->coreModules[$used])) {
                    throw new \InvalidArgumentException(sprintf('Core module "%s" uses unknown core module "%s".', $name, $used));
                }
                $targets[] = self::corePublicApiNode($used);
            }
            foreach ($module->packages as $package) {
                $targets[] = $this->packageTarget(
                    $package,
                    new \InvalidArgumentException(sprintf('Core module "%s" uses unknown package "%s".', $name, $package)),
                );
            }
            foreach ([$publicApi, $internal] as $from) {
                foreach ($targets as $to) {
                    $edges[$from."\0".$to] = ['from' => $from, 'to' => $to];
                }
            }
        }

        return array_values($edges);
    }

    public static function corePublicApiNode(string $module): string
    {
        return sprintf('core:%s:public-api', $module);
    }

    public static function coreInternalNode(string $module): string
    {
        return sprintf('core:%s:internal', $module);
    }

    /**
     * @return list<string>
     */
    private function selectorTargets(string $from, string $selector): array
    {
        if (str_starts_with($selector, self::LAYER_SELECTOR)) {
            $layer = substr($selector, strlen(self::LAYER_SELECTOR));
            $inLayer = array_filter($this->coreModules, static fn (CoreModule $module): bool => $module->layer === $layer);
            if ([] === $inLayer) {
                throw $this->unknownSelector($from, $selector);
            }

            return array_values(array_map(
                static fn (CoreModule $module): string => self::corePublicApiNode($module->name),
                array_filter($inLayer, static fn (CoreModule $module): bool => !$module->restricted),
            ));
        }
        if (str_starts_with($selector, self::CORE_SELECTOR)) {
            $name = substr($selector, strlen(self::CORE_SELECTOR));
            if (!isset($this->coreModules[$name])) {
                throw $this->unknownSelector($from, $selector);
            }

            return [self::corePublicApiNode($name)];
        }
        if (str_starts_with($selector, self::PACKAGE_SELECTOR)) {
            return [$this->packageTarget($selector, $this->unknownSelector($from, $selector))];
        }
        if (array_any(self::UNIT_SELECTORS, static fn (string $prefix): bool => str_starts_with($selector, $prefix))) {
            foreach ($this->units as $unit) {
                if ($unit->id === $selector) {
                    return [$selector];
                }
            }
        }

        throw $this->unknownSelector($from, $selector);
    }

    private function packageTarget(string $selector, \InvalidArgumentException $unknown): string
    {
        if (!isset($this->packages[$selector])) {
            throw $unknown;
        }

        return $selector;
    }

    private function unknownSelector(string $from, string $selector): \InvalidArgumentException
    {
        return new \InvalidArgumentException(sprintf('Unit "%s" allows unknown selector "%s".', $from, $selector));
    }
}
