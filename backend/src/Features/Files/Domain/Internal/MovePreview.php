<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Security\PublicApi\DirectoryGroup;

/**
 * What a move would change: who gains and who loses read access to a
 * moved item, and the names the target already holds.
 */
final readonly class MovePreview
{
    /**
     * @param list<DirectoryGroup> $gains
     * @param list<DirectoryGroup> $loses
     * @param list<string>         $conflicts
     */
    public function __construct(
        public array $gains,
        public array $loses,
        public array $conflicts,
    ) {}
}
