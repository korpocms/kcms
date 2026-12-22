<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * A root with the total size of the files below it.
 */
final readonly class RootSize
{
    public function __construct(
        public Node $root,
        public int $size,
    ) {}
}
