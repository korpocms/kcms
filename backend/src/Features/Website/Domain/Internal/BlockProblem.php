<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

/**
 * One problem of one block, for the editor to show at its field.
 */
final readonly class BlockProblem
{
    /**
     * @param int              $blockIndex the position of the block, as its ID may be the problem
     * @param list<int|string> $path       leads to the value: the name of the field, and for a value inside a list field
     *                                     also the position of the entry and the name of its field; empty if the block
     *                                     itself is the problem
     */
    public function __construct(
        public int $blockIndex,
        public array $path,
        public BlockProblemKind $kind,
    ) {}
}
