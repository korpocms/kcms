<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * The dependency allow-list (docs/architecture/dependencies.json, ADR 026),
 * parsed and validated strictly.
 */
final readonly class AllowList
{
    public const array RUNTIMES = ['php', 'typescript'];

    private const int VERSION = 1;

    /**
     * @param array<string, Graph> $graphs
     */
    private function __construct(private array $graphs) {}

    public static function fromFile(string $path): self
    {
        if (!is_file($path) || !is_readable($path)) {
            throw new \InvalidArgumentException(sprintf('Allow-list "%s" cannot be read.', $path));
        }
        $content = file_get_contents($path);
        if (false === $content) {
            throw new \InvalidArgumentException(sprintf('Allow-list "%s" cannot be read.', $path));
        }

        try {
            $data = json_decode($content, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $exception) {
            throw new \InvalidArgumentException(sprintf('Allow-list "%s" is not valid JSON: %s', $path, $exception->getMessage()), 0, $exception);
        }

        try {
            return self::fromData($data);
        } catch (\InvalidArgumentException $exception) {
            throw new \InvalidArgumentException(sprintf('Allow-list "%s" is malformed: %s', $path, $exception->getMessage()), 0, $exception);
        }
    }

    public static function fromData(mixed $data): self
    {
        $root = self::object($data, 'allow-list', ['description', 'version', 'graphs'], ['description', 'version', 'graphs']);
        self::string($root['description'], 'description');
        if (self::VERSION !== $root['version']) {
            throw new \InvalidArgumentException(sprintf('Field "version" must be %d.', self::VERSION));
        }

        $graphs = [];
        foreach (self::object($root['graphs'], 'graphs', [], self::RUNTIMES) as $runtime => $graph) {
            $graphs[$runtime] = self::parseGraph($runtime, $graph, 'graphs.'.$runtime);
        }

        return new self($graphs);
    }

    public function graph(string $runtime): Graph
    {
        if (!isset($this->graphs[$runtime])) {
            throw new \InvalidArgumentException(sprintf('Allow-list has no graph for runtime "%s".', $runtime));
        }

        return $this->graphs[$runtime];
    }

    private static function parseGraph(string $runtime, mixed $data, string $context): Graph
    {
        $graph = self::object($data, $context, ['root', 'units', 'packages', 'core', 'allow'], ['root', 'namespace', 'units', 'packages', 'core', 'allow']);

        $units = [];
        foreach (self::object($graph['units'], $context.'.units') as $id => $unit) {
            $units[] = self::unit($id, $unit, $context.'.units.'.$id);
        }

        $packages = [];
        foreach (self::object($graph['packages'], $context.'.packages') as $id => $package) {
            $packageContext = $context.'.packages.'.$id;
            $fields = self::object($package, $packageContext, ['path'], ['path', 'namespace', 'module', 'layers']);
            // PHP packages are checked by namespace, which has no layers.
            if (isset($fields['layers']) && 'typescript' !== $runtime) {
                throw new \InvalidArgumentException(sprintf('Package "%s" has layers, but only packages of the typescript graph can have layers.', $id));
            }
            $packages[$id] = new PackageDefinition(
                $id,
                self::string($fields['path'], $packageContext.'.path'),
                isset($fields['namespace']) ? self::string($fields['namespace'], $packageContext.'.namespace') : null,
                isset($fields['module']) ? self::string($fields['module'], $packageContext.'.module') : null,
                self::layers($id, $fields['layers'] ?? [], $packageContext.'.layers'),
            );
        }

        $coreModules = [];
        foreach (self::object($graph['core'], $context.'.core') as $name => $module) {
            $moduleContext = $context.'.core.'.$name;
            $fields = self::object($module, $moduleContext, ['layer', 'uses'], ['layer', 'restricted', 'uses', 'packages']);
            $restricted = $fields['restricted'] ?? false;
            if (!is_bool($restricted)) {
                throw new \InvalidArgumentException(sprintf('Field "%s.restricted" must be a boolean.', $moduleContext));
            }
            $coreModules[$name] = new CoreModule(
                $name,
                self::string($fields['layer'], $moduleContext.'.layer'),
                $restricted,
                self::stringList($fields['uses'], $moduleContext.'.uses'),
                self::stringList($fields['packages'] ?? [], $moduleContext.'.packages'),
            );
        }

        $allow = [];
        foreach (self::object($graph['allow'], $context.'.allow') as $unitId => $selectors) {
            $allow[$unitId] = self::stringList($selectors, $context.'.allow.'.$unitId);
        }

        return new Graph(
            self::string($graph['root'], $context.'.root'),
            isset($graph['namespace']) ? self::string($graph['namespace'], $context.'.namespace') : null,
            $units,
            $coreModules,
            $packages,
            $allow,
        );
    }

    /**
     * @return array<string, PackageLayer>
     */
    private static function layers(string $packageId, mixed $data, string $context): array
    {
        $layers = [];
        foreach (self::object($data, $context) as $name => $layer) {
            $layerContext = $context.'.'.$name;
            $fields = self::object($layer, $layerContext, ['path', 'uses'], ['path', 'uses', 'exported']);
            $exported = $fields['exported'] ?? false;
            if (!is_bool($exported)) {
                throw new \InvalidArgumentException(sprintf('Field "%s.exported" must be a boolean.', $layerContext));
            }
            $layers[$name] = new PackageLayer(
                $packageId,
                $name,
                self::string($fields['path'], $layerContext.'.path'),
                self::stringList($fields['uses'], $layerContext.'.uses'),
                $exported,
            );
        }

        return $layers;
    }

    private static function unit(string $id, mixed $data, string $context): UnitDefinition
    {
        if (is_string($data)) {
            return new UnitDefinition($id, $data, false);
        }
        $fields = self::object($data, $context, ['path', 'files'], ['path', 'files']);
        if ('direct' !== $fields['files']) {
            throw new \InvalidArgumentException(sprintf('Field "%s.files" must be "direct".', $context));
        }

        return new UnitDefinition($id, self::string($fields['path'], $context.'.path'), true);
    }

    /**
     * Checks that the value is a JSON object with the required keys and,
     * when a list of known keys is given, no other keys.
     *
     * @param list<string> $required
     * @param list<string> $known
     *
     * @return array<string, mixed>
     */
    private static function object(mixed $data, string $context, array $required = [], array $known = []): array
    {
        if (!is_array($data) || ([] !== $data && array_is_list($data))) {
            throw new \InvalidArgumentException(sprintf('Field "%s" must be an object.', $context));
        }

        $object = [];
        foreach ($data as $key => $value) {
            $object[(string) $key] = $value;
        }

        $missing = array_diff($required, array_keys($object));
        if ([] !== $missing) {
            throw new \InvalidArgumentException(sprintf('Field "%s" is missing: %s.', $context, implode(', ', $missing)));
        }
        if ([] !== $known) {
            $unknown = array_diff(array_keys($object), $known);
            if ([] !== $unknown) {
                throw new \InvalidArgumentException(sprintf('Field "%s" has unknown fields: %s.', $context, implode(', ', $unknown)));
            }
        }

        return $object;
    }

    private static function string(mixed $value, string $context): string
    {
        if (!is_string($value) || '' === $value) {
            throw new \InvalidArgumentException(sprintf('Field "%s" must be a non-empty string.', $context));
        }

        return $value;
    }

    /**
     * @return list<string>
     */
    private static function stringList(mixed $value, string $context): array
    {
        if (!is_array($value) || !array_is_list($value)) {
            throw new \InvalidArgumentException(sprintf('Field "%s" must be a list.', $context));
        }

        return array_map(static fn (mixed $item): string => self::string($item, $context.'[]'), $value);
    }
}
