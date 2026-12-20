<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * A layer of a TypeScript package: a unit with the ID "<package>.<name>"
 * and a path relative to the package path. It may use the layers of its
 * own package named in "uses". Units outside the package may use only
 * exported layers.
 */
final readonly class PackageLayer
{
    public string $id;

    /**
     * @param list<string> $uses names of layers of the same package
     */
    public function __construct(
        public string $packageId,
        public string $name,
        public string $path,
        public array $uses,
        public bool $exported,
    ) {
        if ('' === $packageId || '' === $name) {
            throw new \InvalidArgumentException('Package layer package and name must not be empty.');
        }
        $this->id = $packageId.'.'.$name;
        if ('' === $path || str_starts_with($path, '/') || str_ends_with($path, '/')) {
            throw new \InvalidArgumentException(sprintf('Layer "%s" path "%s" must be a relative path without leading or trailing slash.', $this->id, $path));
        }
    }
}
