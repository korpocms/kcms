<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * The latest revision of a page, which its editors work on.
 */
final readonly class DraftRevision
{
    /**
     * @param null|int $publishedNumber the number of the revision visitors see, null while the page is not published
     */
    public function __construct(
        public Slug $slug,
        public bool $isHomepage,
        public ?int $publishedNumber,
        public Revision $revision,
    ) {}
}
