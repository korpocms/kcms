<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Features\Website\Domain\Model\DraftRevision;
use Kcms\Features\Website\Domain\Model\Page;
use Kcms\Features\Website\Domain\Model\PageSummary;
use Kcms\Features\Website\Domain\Model\PublishedRevision;
use Kcms\Features\Website\Domain\Model\Revision;
use Kcms\Features\Website\Domain\Model\Slug;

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
     * Every page, by title.
     *
     * @return list<PageSummary>|SummariesFailure
     */
    #[\NoDiscard]
    public function summaries(): array|SummariesFailure;

    /**
     * The latest revision of the page with the ID or the slug.
     */
    #[\NoDiscard]
    public function draft(Slug|string $page): DraftRevision|DraftRevisionFailure;

    /**
     * Adds a page that is not published yet, with its first revision.
     */
    #[\NoDiscard]
    public function insertPage(Page $page, Revision $first): ?InsertPageFailure;

    /**
     * Adds a revision. Its number decides between two editors who save at
     * the same time: the second one finds it taken.
     */
    #[\NoDiscard]
    public function insertRevision(Revision $revision): ?InsertRevisionFailure;

    /**
     * Shows visitors the revision of the page with the given number.
     */
    #[\NoDiscard]
    public function publish(string $pageId, int $number): ?PublishRevisionFailure;

    /**
     * Shows visitors the page no longer. A page that is not published
     * stays so.
     */
    #[\NoDiscard]
    public function unpublish(string $pageId): ?UnpublishPageFailure;

    /**
     * Deletes a page that is neither published nor the homepage, with its
     * revisions.
     */
    #[\NoDiscard]
    public function deletePage(string $pageId): ?DeletePageFailure;

    /**
     * Moves the page to another address. Its old one is free again.
     *
     * @param bool $alsoPublished whether to move a page that visitors see
     */
    #[\NoDiscard]
    public function changeSlug(string $pageId, Slug $slug, bool $alsoPublished): ?ChangeSlugFailure;

    /**
     * Makes the published page the homepage.
     */
    #[\NoDiscard]
    public function selectHomepage(string $pageId): ?SelectHomepageFailure;
}
