<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * A package outside the module graph that units may use, identified by a
 * PHP namespace or a TypeScript module name. A TypeScript package can be
 * split into layers.
 */
final readonly class PackageDefinition
{
    /**
     * @param array<string, PackageLayer> $layers by name
     */
    public function __construct(
        public string $id,
        public string $path,
        public ?string $namespace,
        public ?string $module,
        public array $layers = [],
    ) {
        if ('' === $id || '' === $path) {
            throw new \InvalidArgumentException('Package ID and path must not be empty.');
        }
        if ((null === $namespace) === (null === $module)) {
            throw new \InvalidArgumentException(sprintf('Package "%s" must have either a namespace or a module.', $id));
        }
        foreach ($layers as $layer) {
            foreach ($layer->uses as $used) {
                if (!isset($layers[$used])) {
                    throw new \InvalidArgumentException(sprintf('Layer "%s" uses unknown layer "%s"; a layer may use only layers of its own package.', $layer->id, $used));
                }
            }
        }
    }
}
