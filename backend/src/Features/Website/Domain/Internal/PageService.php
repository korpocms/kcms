<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\BlockDefinition;
use Kcms\Features\Website\Domain\Model\DraftRevision;
use Kcms\Features\Website\Domain\Model\Page;
use Kcms\Features\Website\Domain\Model\PageSummary;
use Kcms\Features\Website\Domain\Model\ParseSlugFailure;
use Kcms\Features\Website\Domain\Model\PublishedRevision;
use Kcms\Features\Website\Domain\Model\Revision;
use Kcms\Features\Website\Domain\Model\Slug;
use Kcms\Features\Website\Domain\Model\TextField;
use Kcms\Features\Website\Domain\Ports\DeletePageFailure;
use Kcms\Features\Website\Domain\Ports\DraftRevisionFailure;
use Kcms\Features\Website\Domain\Ports\InsertPageFailure;
use Kcms\Features\Website\Domain\Ports\InsertRevisionFailure;
use Kcms\Features\Website\Domain\Ports\PageStore;
use Kcms\Features\Website\Domain\Ports\PublishedRevisionFailure;
use Kcms\Features\Website\Domain\Ports\PublishRevisionFailure;
use Kcms\Features\Website\Domain\Ports\SummariesFailure;
use Kcms\Features\Website\Domain\Ports\UnpublishPageFailure;
use Psr\Log\LoggerInterface;

/**
 * The pages and their revisions (ADR 022).
 */
final readonly class PageService
{
    public function __construct(
        private PageStore $pages,
        private BlockCatalog $catalog,
        private BlockValidator $validator,
        private ReferenceValidator $references,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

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

    /**
     * @return list<PageSummary>|ListPagesFailure by title
     */
    #[\NoDiscard]
    public function list(): array|ListPagesFailure
    {
        $summaries = $this->pages->summaries();
        if ($summaries instanceof SummariesFailure) {
            return match ($summaries) {
                SummariesFailure::DatabaseFailed => ListPagesFailure::DatabaseFailed,
            };
        }

        return $summaries;
    }

    #[\NoDiscard]
    public function draft(string $pageId): DraftRevision|ReadDraftFailure
    {
        $draft = $this->pages->draft($pageId);
        if ($draft instanceof DraftRevisionFailure) {
            return match ($draft) {
                DraftRevisionFailure::NotFound => ReadDraftFailure::UnknownPage,
                DraftRevisionFailure::CorruptRecord => ReadDraftFailure::ContentUnreadable,
                DraftRevisionFailure::DatabaseFailed => ReadDraftFailure::DatabaseFailed,
            };
        }

        return $draft;
    }

    /**
     * The latest revision of the page at the slug, published or not.
     */
    #[\NoDiscard]
    public function preview(string $slug): DraftRevision|ReadPreviewFailure
    {
        $parsed = Slug::parse($slug);
        if ($parsed instanceof ParseSlugFailure) {
            return ReadPreviewFailure::NotFound;
        }
        $draft = $this->pages->draft($parsed);
        if ($draft instanceof DraftRevisionFailure) {
            return match ($draft) {
                DraftRevisionFailure::NotFound => ReadPreviewFailure::NotFound,
                DraftRevisionFailure::CorruptRecord => ReadPreviewFailure::ContentUnreadable,
                DraftRevisionFailure::DatabaseFailed => ReadPreviewFailure::DatabaseFailed,
            };
        }

        return $draft;
    }

    /**
     * @return list<BlockDefinition> in the order the editor offers them
     */
    public function blockTypes(): array
    {
        return $this->catalog->definitions();
    }

    /**
     * Adds an empty page that is not published.
     *
     * @return CreatePageFailure|string the ID of the page
     */
    #[\NoDiscard]
    public function create(string $title, string $slug, string $authorId): CreatePageFailure|string
    {
        if (null !== self::titleProblem($title)) {
            return CreatePageFailure::TitleInvalid;
        }
        $parsed = Slug::parse($slug);
        if ($parsed instanceof ParseSlugFailure) {
            return match ($parsed) {
                ParseSlugFailure::Malformed, ParseSlugFailure::TooLong => CreatePageFailure::SlugMalformed,
                ParseSlugFailure::Reserved => CreatePageFailure::SlugReserved,
            };
        }
        $pageId = Uuid::generate();
        $revisionId = Uuid::generate();
        if ($pageId instanceof GenerateUuidFailure || $revisionId instanceof GenerateUuidFailure) {
            return CreatePageFailure::RandomnessFailed;
        }
        $now = $this->clock->now();
        $inserted = $this->pages->insertPage(
            new Page($pageId, $parsed, null, $now),
            new Revision($revisionId, $pageId, 1, $authorId, $now, trim($title), []),
        );
        if (null !== $inserted) {
            return match ($inserted) {
                InsertPageFailure::SlugTaken => CreatePageFailure::SlugTaken,
                InsertPageFailure::DatabaseFailed => CreatePageFailure::DatabaseFailed,
            };
        }

        return $pageId;
    }

    /**
     * Saves the next revision of the page, the new draft.
     *
     * @param int         $baseNumber the number of the revision the changes are based on, which must be the latest
     * @param list<Block> $blocks
     *
     * @return int|SaveDraftFailure the number of the saved revision
     */
    #[\NoDiscard]
    public function save(string $pageId, int $baseNumber, string $title, array $blocks, string $authorId): int|SaveDraftFailure
    {
        $titleProblem = self::titleProblem($title);
        $invalid = $this->validator->validate($blocks);
        if (null !== $titleProblem || null !== $invalid) {
            return new DraftInvalid($titleProblem, $invalid->problems ?? []);
        }
        $referenceProblems = $this->references->problems($blocks);
        if ($referenceProblems instanceof CheckReferencesFailure) {
            return SaveDraftRefused::DatabaseFailed;
        }
        if ([] !== $referenceProblems) {
            return new DraftInvalid(null, $referenceProblems);
        }
        $draft = $this->pages->draft($pageId);
        if ($draft instanceof DraftRevisionFailure) {
            return match ($draft) {
                DraftRevisionFailure::NotFound => SaveDraftRefused::UnknownPage,
                DraftRevisionFailure::CorruptRecord => SaveDraftRefused::ContentUnreadable,
                DraftRevisionFailure::DatabaseFailed => SaveDraftRefused::DatabaseFailed,
            };
        }
        if ($baseNumber !== $draft->revision->number) {
            return SaveDraftRefused::Outdated;
        }
        $id = Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return SaveDraftRefused::RandomnessFailed;
        }
        $number = $baseNumber + 1;
        $inserted = $this->pages->insertRevision(new Revision($id, $pageId, $number, $authorId, $this->clock->now(), trim($title), $blocks));
        if (null !== $inserted) {
            return match ($inserted) {
                // Someone else saved since the draft was read above.
                InsertRevisionFailure::NumberTaken => SaveDraftRefused::Outdated,
                InsertRevisionFailure::UnknownPage => SaveDraftRefused::UnknownPage,
                InsertRevisionFailure::DatabaseFailed => SaveDraftRefused::DatabaseFailed,
            };
        }

        return $number;
    }

    #[\NoDiscard]
    public function publish(string $pageId, int $number): ?PublishDraftFailure
    {
        $failure = $this->pages->publish($pageId, $number);
        if (null !== $failure) {
            return match ($failure) {
                PublishRevisionFailure::UnknownRevision => PublishDraftFailure::UnknownRevision,
                PublishRevisionFailure::DatabaseFailed => PublishDraftFailure::DatabaseFailed,
            };
        }
        $this->logger->info('Page published', ['page' => $pageId, 'revision' => $number]);

        return null;
    }

    #[\NoDiscard]
    public function unpublish(string $pageId): ?WithdrawPageFailure
    {
        $failure = $this->pages->unpublish($pageId);
        if (null !== $failure) {
            return match ($failure) {
                UnpublishPageFailure::UnknownPage => WithdrawPageFailure::UnknownPage,
                UnpublishPageFailure::IsHomepage => WithdrawPageFailure::IsHomepage,
                UnpublishPageFailure::DatabaseFailed => WithdrawPageFailure::DatabaseFailed,
            };
        }
        $this->logger->info('Page unpublished', ['page' => $pageId]);

        return null;
    }

    #[\NoDiscard]
    public function delete(string $pageId): ?RemovePageFailure
    {
        $failure = $this->pages->deletePage($pageId);
        if (null !== $failure) {
            return match ($failure) {
                DeletePageFailure::UnknownPage => RemovePageFailure::UnknownPage,
                DeletePageFailure::IsPublished => RemovePageFailure::IsPublished,
                DeletePageFailure::IsHomepage => RemovePageFailure::IsHomepage,
                DeletePageFailure::DatabaseFailed => RemovePageFailure::DatabaseFailed,
            };
        }
        $this->logger->info('Page deleted', ['page' => $pageId]);

        return null;
    }

    private static function titleProblem(string $title): ?BlockProblemKind
    {
        return BlockValidator::problemOf(new TextField('title', 'Titel', isRequired: true), $title);
    }
}
