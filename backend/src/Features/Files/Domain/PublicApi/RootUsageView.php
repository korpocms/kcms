<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The total size in bytes of the files below a root.
 */
final readonly class RootUsageView
{
    public function __construct(
        public string $id,
        public string $name,
        public int $size,
    ) {}
}
