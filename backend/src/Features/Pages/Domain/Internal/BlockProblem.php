<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\Internal;

/**
 * One problem of one block, for the editor to show at its field.
 */
final readonly class BlockProblem
{
    /**
     * @param int         $blockIndex the position of the block, as its ID may be the problem
     * @param null|string $field      the name of the field, null if the block itself is the problem
     */
    public function __construct(
        public int $blockIndex,
        public ?string $field,
        public BlockProblemKind $kind,
    ) {}
}
