<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * A page without its blocks, for the page list.
 */
final readonly class PageSummary
{
    /**
     * @param string             $title             the title of the latest revision
     * @param int                $latestRevision    the number of the latest revision, the draft
     * @param null|int           $publishedRevision the number of the revision visitors see, null while the page is not published
     * @param \DateTimeImmutable $savedAt           when the latest revision was saved
     */
    public function __construct(
        public string $id,
        public string $slug,
        public string $title,
        public bool $isHomepage,
        public int $latestRevision,
        public ?int $publishedRevision,
        public \DateTimeImmutable $savedAt,
    ) {}
}
