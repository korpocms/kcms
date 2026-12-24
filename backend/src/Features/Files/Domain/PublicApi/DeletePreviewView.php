<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * What a deletion would remove, the whole subtrees counted, also what
 * the principal may not see.
 */
final readonly class DeletePreviewView
{
    public function __construct(
        public int $files,
        public int $directories,
    ) {}
}
