<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * A unit of a module graph: a directory pattern relative to the graph root.
 * A direct unit covers only the files directly in that directory.
 */
final readonly class UnitDefinition
{
    public function __construct(
        public string $id,
        public string $pathPattern,
        public bool $direct,
    ) {
        if ('' === $id) {
            throw new \InvalidArgumentException('Unit ID must not be empty.');
        }
        if ('' === $pathPattern || str_starts_with($pathPattern, '/') || str_ends_with($pathPattern, '/')) {
            throw new \InvalidArgumentException(sprintf('Unit "%s" path "%s" must be a relative path without leading or trailing slash.', $id, $pathPattern));
        }
    }

    /**
     * @return list<string>
     */
    public function segments(): array
    {
        return explode('/', $this->pathPattern);
    }
}
