<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * A page with the content of its latest revision, for the editor.
 */
final readonly class PageDraftView
{
    /**
     * @param int                 $latestRevision    the number of the latest revision, which the next save is based on
     * @param null|int            $publishedRevision the number of the revision visitors see, null while the page is not published
     * @param list<PageBlock>     $blocks
     * @param list<BlockTypeView> $blockTypes        the types the editor offers, in its order
     * @param bool                $canPublish        whether the caller may publish and unpublish pages
     */
    public function __construct(
        public string $id,
        public string $slug,
        public string $title,
        public bool $isHomepage,
        public int $latestRevision,
        public ?int $publishedRevision,
        public array $blocks,
        public array $blockTypes,
        public bool $canPublish,
        public PageSeo $seo,
    ) {}
}
