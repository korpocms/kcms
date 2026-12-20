<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * Maps source paths to the units of a graph (ADR 026). Paths are relative
 * to the graph root and use forward slashes.
 *
 * The placeholders {feature} and {core} match exactly one directory. A
 * direct unit matches only files directly in its directory and takes
 * precedence over a unit with the same path; otherwise the longest
 * matching path wins.
 */
final readonly class UnitResolver
{
    private const string FEATURE = '{feature}';
    private const string CORE = '{core}';

    /**
     * @param list<UnitDefinition>             $units
     * @param array<string, PackageDefinition> $packages
     * @param list<string>                     $features
     * @param list<string>                     $coreModulesOnDisk
     */
    private function __construct(
        private array $units,
        private array $packages,
        private array $features,
        private array $coreModulesOnDisk,
    ) {}

    public static function forGraph(Graph $graph): self
    {
        return new self($graph->units(), $graph->packages(), [], []);
    }

    /**
     * Also lists the feature and core module directories that exist below
     * the source root, which is the graph root on disk.
     */
    public static function discover(Graph $graph, string $sourceRoot): self
    {
        $units = $graph->units();

        return new self(
            $units,
            $graph->packages(),
            self::directories($sourceRoot, self::parentOf($units, self::FEATURE)),
            self::directories($sourceRoot, self::parentOf($units, self::CORE)),
        );
    }

    public function resolve(string $relativePath): ?ResolvedUnit
    {
        $segments = explode('/', $relativePath);
        $best = null;
        $bestScore = -1;

        foreach ($this->units as $unit) {
            $match = self::match($unit, $segments);
            if (null === $match) {
                continue;
            }
            // Longer paths win; at equal length a direct unit wins.
            $score = count($unit->segments()) * 2 + ($unit->direct ? 1 : 0);
            if ($score > $bestScore) {
                $bestScore = $score;
                $best = new ResolvedUnit($unit->id, $match[self::FEATURE] ?? null, $match[self::CORE] ?? null);
            }
        }

        return $best;
    }

    /**
     * Maps a path relative to the repository root to the package unit it
     * belongs to: the package itself if it has no layers, otherwise the
     * layer with the longest matching path. Returns null for a path
     * outside every package and for a file of a layered package that is
     * in none of its layers.
     */
    public function resolvePackageFile(string $repositoryPath): ?ResolvedUnit
    {
        foreach ($this->packages as $package) {
            $prefix = $package->path.'/';
            if (!str_starts_with($repositoryPath, $prefix)) {
                continue;
            }
            if ([] === $package->layers) {
                return new ResolvedUnit($package->id, null, null);
            }

            $packagePath = substr($repositoryPath, strlen($prefix));
            $best = null;
            foreach ($package->layers as $layer) {
                if (str_starts_with($packagePath, $layer->path.'/') && (null === $best || strlen($layer->path) > strlen($best->path))) {
                    $best = $layer;
                }
            }

            return null === $best ? null : new ResolvedUnit($best->id, null, null);
        }

        return null;
    }

    /**
     * @return list<string>
     */
    public function features(): array
    {
        return $this->features;
    }

    /**
     * @return list<string>
     */
    public function coreModulesOnDisk(): array
    {
        return $this->coreModulesOnDisk;
    }

    /**
     * Returns the placeholder values if the path belongs to the unit.
     *
     * @param list<string> $path
     *
     * @return null|array<string, string>
     */
    private static function match(UnitDefinition $unit, array $path): ?array
    {
        $pattern = $unit->segments();
        $directoryDepth = count($path) - 1;
        if ($unit->direct ? $directoryDepth !== count($pattern) : $directoryDepth < count($pattern)) {
            return null;
        }

        $captured = [];
        foreach ($pattern as $index => $segment) {
            $actual = $path[$index];
            if ('' === $actual) {
                return null;
            }
            if (self::FEATURE === $segment || self::CORE === $segment) {
                $captured[$segment] = $actual;
            } elseif ($segment !== $actual) {
                return null;
            }
        }

        return $captured;
    }

    /**
     * The directory that holds the directories a placeholder stands for.
     *
     * @param list<UnitDefinition> $units
     */
    private static function parentOf(array $units, string $placeholder): ?string
    {
        foreach ($units as $unit) {
            $segments = $unit->segments();
            $index = array_search($placeholder, $segments, true);
            if (false !== $index) {
                return implode('/', array_slice($segments, 0, $index));
            }
        }

        return null;
    }

    /**
     * @return list<string>
     */
    private static function directories(string $sourceRoot, ?string $parent): array
    {
        if (null === $parent) {
            return [];
        }
        $directory = rtrim($sourceRoot, '/').('' === $parent ? '' : '/'.$parent);
        if (!is_dir($directory)) {
            return [];
        }
        $entries = scandir($directory);
        if (false === $entries) {
            return [];
        }

        $names = array_values(array_filter(
            $entries,
            static fn (string $entry): bool => '.' !== $entry && '..' !== $entry && is_dir($directory.'/'.$entry),
        ));
        sort($names);

        return $names;
    }
}
