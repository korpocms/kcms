<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\BlockDefinition;
use Kcms\Features\Website\Domain\Model\DraftRevision;
use Kcms\Features\Website\Domain\Model\ImageField;
use Kcms\Features\Website\Domain\Model\Page;
use Kcms\Features\Website\Domain\Model\PageSummary;
use Kcms\Features\Website\Domain\Model\ParseSlugFailure;
use Kcms\Features\Website\Domain\Model\PublishedRevision;
use Kcms\Features\Website\Domain\Model\Revision;
use Kcms\Features\Website\Domain\Model\Seo;
use Kcms\Features\Website\Domain\Model\Slug;
use Kcms\Features\Website\Domain\Model\TextField;
use Kcms\Features\Website\Domain\Ports\ChangeSlugFailure;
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
    /** The most characters of a description for search results or a shared link. */
    private const int MAX_DESCRIPTION_LENGTH = 500;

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
     * @param null|Seo    $seo        null keeps the attributes of the latest revision
     *
     * @return int|SaveDraftFailure the number of the saved revision
     */
    #[\NoDiscard]
    public function save(string $pageId, int $baseNumber, string $title, array $blocks, string $authorId, ?Seo $seo = null): int|SaveDraftFailure
    {
        $titleProblem = self::titleProblem($title);
        $invalid = $this->validator->validate($blocks);
        $seoProblems = null === $seo ? [] : self::seoProblems($seo);
        if (null !== $titleProblem || null !== $invalid || [] !== $seoProblems) {
            return new DraftInvalid($titleProblem, $invalid->problems ?? [], $seoProblems);
        }
        $referenceProblems = $this->references->problems($blocks);
        if ($referenceProblems instanceof CheckReferencesFailure) {
            return SaveDraftRefused::DatabaseFailed;
        }
        $knowsImage = null === $seo?->image ? true : $this->references->knowsImage($seo->image->id);
        if ($knowsImage instanceof KnowsImageFailure) {
            return SaveDraftRefused::DatabaseFailed;
        }
        if ([] !== $referenceProblems || !$knowsImage) {
            return new DraftInvalid(null, $referenceProblems, $knowsImage ? [] : ['image' => BlockProblemKind::ImageUnknown]);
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
        $inserted = $this->pages->insertRevision(new Revision(
            $id,
            $pageId,
            $number,
            $authorId,
            $this->clock->now(),
            trim($title),
            $blocks,
            null === $seo ? $draft->revision->seo : self::trimmed($seo),
        ));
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

    /**
     * Moves a page to another address; the old one answers 404 from then on.
     *
     * @param bool $alsoPublished whether the caller may move a page that visitors see
     */
    #[\NoDiscard]
    public function changeSlug(string $pageId, string $slug, bool $alsoPublished): ?ChangeAddressFailure
    {
        $parsed = Slug::parse($slug);
        if ($parsed instanceof ParseSlugFailure) {
            return match ($parsed) {
                ParseSlugFailure::Malformed, ParseSlugFailure::TooLong => ChangeAddressFailure::SlugMalformed,
                ParseSlugFailure::Reserved => ChangeAddressFailure::SlugReserved,
            };
        }
        $failure = $this->pages->changeSlug($pageId, $parsed, $alsoPublished);
        if (null !== $failure) {
            return match ($failure) {
                ChangeSlugFailure::UnknownPage => ChangeAddressFailure::UnknownPage,
                ChangeSlugFailure::SlugTaken => ChangeAddressFailure::SlugTaken,
                ChangeSlugFailure::IsPublished => ChangeAddressFailure::IsPublished,
                ChangeSlugFailure::DatabaseFailed => ChangeAddressFailure::DatabaseFailed,
            };
        }
        $this->logger->info('Address of a page changed', ['page' => $pageId, 'slug' => $parsed->value]);

        return null;
    }

    /**
     * @return array<string, BlockProblemKind> by the name of the attribute
     */
    private static function seoProblems(Seo $seo): array
    {
        return array_filter([
            'searchTitle' => BlockValidator::problemOf(new TextField('searchTitle', 'Suchtitel'), $seo->searchTitle),
            'description' => BlockValidator::problemOf(new TextField('description', 'Beschreibung', maxLength: self::MAX_DESCRIPTION_LENGTH), $seo->description),
            'socialTitle' => BlockValidator::problemOf(new TextField('socialTitle', 'Titel beim Teilen'), $seo->socialTitle),
            'socialDescription' => BlockValidator::problemOf(new TextField('socialDescription', 'Beschreibung beim Teilen', maxLength: self::MAX_DESCRIPTION_LENGTH), $seo->socialDescription),
            'image' => null === $seo->image ? null : BlockValidator::problemOf(new ImageField('image', 'Bild beim Teilen'), get_object_vars($seo->image)),
        ], static fn (?BlockProblemKind $problem): bool => null !== $problem);
    }

    private static function trimmed(Seo $seo): Seo
    {
        return new Seo(trim($seo->searchTitle), trim($seo->description), trim($seo->socialTitle), trim($seo->socialDescription), $seo->isIndexed, $seo->image);
    }

    private static function titleProblem(string $title): ?BlockProblemKind
    {
        return BlockValidator::problemOf(new TextField('title', 'Titel', isRequired: true), $title);
    }
}
