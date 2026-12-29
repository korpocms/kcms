<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * What a page shows: its published revision for visitors, or its latest
 * one for a preview.
 */
final readonly class PageContent
{
    /**
     * @param bool                     $isHomepage whether visitors see it at "/" instead of its slug
     * @param list<PageBlock>          $blocks
     * @param array<string, PageImage> $images     the images its values name, by ID; a deleted one is missing
     * @param array<string, string>    $pagePaths  the addresses of the pages its links lead to, by page ID, such as
     *                                             "/ueber-uns"; one that the viewer cannot open is missing
     */
    public function __construct(
        public string $slug,
        public bool $isHomepage,
        public string $title,
        public array $blocks,
        public array $images = [],
        public array $pagePaths = [],
        public PageSeo $seo = new PageSeo(),
    ) {}
}
