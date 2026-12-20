<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * The concrete units of a PHP graph: every unit of every feature found
 * on disk, both units of every declared core module, the app units, and
 * the packages, with the units each of them may depend on (ADR 026).
 */
final readonly class ConcreteUnits
{
    private const string FEATURE = '{feature}';
    private const string CORE = '{core}';

    /**
     * @param list<ConcreteUnit>          $units
     * @param list<ConcreteUnit>          $checked
     * @param array<string, list<string>> $edges   target nodes by source node
     */
    private function __construct(
        private array $units,
        private array $checked,
        private array $edges,
    ) {}

    public static function discover(Graph $graph, string $sourceRoot): self
    {
        $namespace = $graph->namespace();
        if (null === $namespace) {
            throw new \InvalidArgumentException('Concrete units need a graph with a namespace.');
        }
        $resolver = UnitResolver::discover($graph, $sourceRoot);

        $units = [];
        $checked = [];
        foreach ($graph->units() as $unit) {
            $segments = $unit->segments();
            if (in_array(self::FEATURE, $segments, true)) {
                foreach ($resolver->features() as $feature) {
                    $checked[] = $units[] = new ConcreteUnit(
                        $unit->id,
                        $feature.'.'.self::camelCase(substr($unit->id, strlen('feature:'))),
                        self::namespaceOf($namespace, $unit->pathPattern, self::FEATURE, $feature),
                        $unit->direct,
                        $feature,
                    );
                }
            } elseif (in_array(self::CORE, $segments, true)) {
                // Every declared module is a possible target; only modules
                // found on disk need a rule of their own.
                foreach ($graph->coreModules() as $module) {
                    $concrete = $units[] = new ConcreteUnit(
                        self::coreNode($unit->id, $module->name),
                        'core.'.$module->name.'.'.self::camelCase(substr($unit->id, strlen('core:'))),
                        self::namespaceOf($namespace, $unit->pathPattern, self::CORE, $module->name),
                        $unit->direct,
                        null,
                    );
                    if (in_array($module->name, $resolver->coreModulesOnDisk(), true)) {
                        $checked[] = $concrete;
                    }
                }
            } else {
                $checked[] = $units[] = new ConcreteUnit(
                    $unit->id,
                    self::camelCase(str_replace(':', '.', $unit->id)),
                    self::namespaceOf($namespace, $unit->pathPattern),
                    $unit->direct,
                    null,
                );
            }
        }
        foreach ($graph->packages() as $package) {
            $packageNamespace = trim($package->namespace ?? '', '\\');
            if ('' === $packageNamespace) {
                continue;
            }
            $checked[] = $units[] = new ConcreteUnit(
                $package->id,
                self::camelCase(str_replace(':', '.', $package->id)),
                $packageNamespace,
                false,
                null,
            );
        }

        $edges = [];
        foreach ($graph->expandedEdges() as $edge) {
            $edges[$edge['from']][] = $edge['to'];
        }

        return new self($units, $checked, $edges);
    }

    /**
     * The units that need a rule: those of features and core modules found
     * on disk, the app units, and the packages.
     *
     * @return list<ConcreteUnit>
     */
    public function checked(): array
    {
        return $this->checked;
    }

    /**
     * The other units a unit may depend on. A feature unit reaches only
     * the units of its own feature; app units reach every feature.
     *
     * @return list<ConcreteUnit>
     */
    public function allowedTargets(ConcreteUnit $unit): array
    {
        $targets = [];
        foreach ($this->edges[$unit->node] ?? [] as $node) {
            foreach ($this->units as $candidate) {
                if ($candidate->node !== $node) {
                    continue;
                }
                if (null !== $unit->feature && null !== $candidate->feature && $unit->feature !== $candidate->feature) {
                    continue;
                }
                $targets[] = $candidate;
            }
        }

        return $targets;
    }

    /**
     * The units inside a unit's namespace that take precedence over it:
     * units with a longer path, and a direct unit with the same path.
     * Their classes do not belong to the unit.
     *
     * @return list<ConcreteUnit>
     */
    public function nestedIn(ConcreteUnit $unit): array
    {
        if ($unit->direct) {
            return [];
        }

        return array_values(array_filter(
            $this->units,
            static fn (ConcreteUnit $other): bool => $other !== $unit
                && (str_starts_with($other->namespace, $unit->namespace.'\\')
                    || ($other->direct && $other->namespace === $unit->namespace)),
        ));
    }

    /**
     * @return non-empty-string
     */
    private static function namespaceOf(string $root, string $pathPattern, ?string $placeholder = null, string $value = ''): string
    {
        $path = null === $placeholder ? $pathPattern : str_replace($placeholder, $value, $pathPattern);

        return trim($root, '\\').'\\'.str_replace('/', '\\', $path);
    }

    private static function coreNode(string $unitId, string $module): string
    {
        return match ($unitId) {
            'core:public-api' => Graph::corePublicApiNode($module),
            'core:internal' => Graph::coreInternalNode($module),
            default => throw new \InvalidArgumentException(sprintf('Core unit "%s" must be "core:public-api" or "core:internal".', $unitId)),
        };
    }

    /**
     * Turns "domain.public-api" into "domain.publicApi", so that names stay
     * readable in PHPStan error identifiers, which allow no hyphens.
     */
    private static function camelCase(string $name): string
    {
        return preg_replace_callback('/-([a-z0-9])/', static fn (array $match): string => strtoupper($match[1]), $name) ?? $name;
    }
}
