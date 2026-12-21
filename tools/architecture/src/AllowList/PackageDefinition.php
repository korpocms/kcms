<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * A package outside the module graph that units may use, identified by a
 * PHP namespace or a TypeScript module name.
 */
final readonly class PackageDefinition
{
    public function __construct(
        public string $id,
        public string $path,
        public ?string $namespace,
        public ?string $module,
    ) {
        if ('' === $id || '' === $path) {
            throw new \InvalidArgumentException('Package ID and path must not be empty.');
        }
        if ((null === $namespace) === (null === $module)) {
            throw new \InvalidArgumentException(sprintf('Package "%s" must have either a namespace or a module.', $id));
        }
    }
}
