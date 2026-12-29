<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

/**
 * An ID that a value of a block names, and where the value is.
 */
final readonly class BlockReference
{
    /**
     * @param list<int|string> $path leads to the value, as in BlockProblem
     */
    public function __construct(
        public string $id,
        public int $blockIndex,
        public array $path,
    ) {}
}
