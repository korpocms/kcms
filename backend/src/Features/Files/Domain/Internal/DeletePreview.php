<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

/**
 * What deleting would remove, the whole subtrees counted.
 */
final readonly class DeletePreview
{
    public function __construct(
        public int $files,
        public int $directories,
    ) {}
}
