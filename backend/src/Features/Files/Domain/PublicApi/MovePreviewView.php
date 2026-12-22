<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * What a move would change, shown before the user confirms it.
 */
final readonly class MovePreviewView
{
    /**
     * @param list<GroupOptionView> $gains     the groups that would gain read access to a moved item
     * @param list<GroupOptionView> $loses     the groups that would lose it
     * @param list<string>          $conflicts the names of moved items the target already holds
     */
    public function __construct(
        public array $gains,
        public array $loses,
        public array $conflicts,
    ) {}
}
