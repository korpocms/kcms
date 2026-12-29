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
     * @param bool            $isHomepage whether visitors see it at "/" instead of its slug
     * @param list<PageBlock> $blocks
     */
    public function __construct(
        public string $slug,
        public bool $isHomepage,
        public string $title,
        public array $blocks,
        public PageSeo $seo = new PageSeo(),
    ) {}
}
