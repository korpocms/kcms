<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\Internal;

use Kcms\Features\Pages\Domain\Model\ParseSlugFailure;
use Kcms\Features\Pages\Domain\Model\PublishedRevision;
use Kcms\Features\Pages\Domain\Model\Slug;
use Kcms\Features\Pages\Domain\Ports\PageStore;
use Kcms\Features\Pages\Domain\Ports\PublishedRevisionFailure;

/**
 * The pages and their revisions (ADR 022).
 */
final readonly class PageService
{
    public function __construct(private PageStore $pages) {}

    /**
     * @param null|string $slug the address below the root, null for the homepage
     */
    #[\NoDiscard]
    public function published(?string $slug): PublishedFailure|PublishedRevision
    {
        $parsed = null === $slug ? null : Slug::parse($slug);
        if ($parsed instanceof ParseSlugFailure) {
            // No page can have such an address.
            return PublishedFailure::NotFound;
        }
        $published = $this->pages->published($parsed);
        if ($published instanceof PublishedRevisionFailure) {
            return match ($published) {
                PublishedRevisionFailure::NotFound => PublishedFailure::NotFound,
                PublishedRevisionFailure::CorruptRecord => PublishedFailure::ContentUnreadable,
                PublishedRevisionFailure::DatabaseFailed => PublishedFailure::DatabaseFailed,
            };
        }

        return $published;
    }
}
