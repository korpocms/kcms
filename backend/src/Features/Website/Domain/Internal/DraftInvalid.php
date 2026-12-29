<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

/**
 * The title, the SEO attributes, or the blocks break their rules; nothing was saved.
 */
final readonly class DraftInvalid implements SaveDraftFailure
{
    /**
     * @param null|BlockProblemKind           $title  what is wrong with the title, null if nothing is
     * @param list<BlockProblem>              $blocks
     * @param array<string, BlockProblemKind> $seo    by the name of the attribute
     */
    public function __construct(
        public ?BlockProblemKind $title,
        public array $blocks,
        public array $seo = [],
    ) {}
}
