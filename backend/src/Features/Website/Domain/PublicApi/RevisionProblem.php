<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * One problem of a revision to save, for the editor to show at its field.
 */
final readonly class RevisionProblem
{
    /**
     * @param null|int         $blockIndex the position of the block, null for a value of the page itself
     * @param list<int|string> $path       leads to the value, as in BlockProblem; empty for the block itself, and ["title"] or ["seo", "description"] for the page
     */
    public function __construct(
        public ?int $blockIndex,
        public array $path,
        public RevisionProblemKind $kind,
    ) {}
}
