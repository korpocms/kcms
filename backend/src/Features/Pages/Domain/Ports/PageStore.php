<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\Ports;

use Kcms\Features\Pages\Domain\Model\Page;
use Kcms\Features\Pages\Domain\Model\PublishedRevision;
use Kcms\Features\Pages\Domain\Model\Revision;
use Kcms\Features\Pages\Domain\Model\Slug;

/**
 * The pages, their revisions, and which page is the homepage (ADR 022).
 */
interface PageStore
{
    /**
     * The published revision of the page at the slug, or of the homepage
     * for null.
     */
    #[\NoDiscard]
    public function published(?Slug $slug): PublishedRevision|PublishedRevisionFailure;

    /**
     * Adds a page that is not published yet, without a revision.
     */
    #[\NoDiscard]
    public function insertPage(Page $page): ?InsertPageFailure;

    /**
     * Adds a revision. Its number decides between two editors who save at
     * the same time: the second one finds it taken.
     */
    #[\NoDiscard]
    public function insertRevision(Revision $revision): ?InsertRevisionFailure;

    /**
     * Shows visitors the given revision of the page, or none for null. An
     * unknown page changes nothing.
     */
    #[\NoDiscard]
    public function publish(string $pageId, ?string $revisionId): ?PublishRevisionFailure;

    /**
     * Makes the page the homepage. Visitors see it once it is published.
     */
    #[\NoDiscard]
    public function selectHomepage(string $pageId): ?SelectHomepageFailure;
}
