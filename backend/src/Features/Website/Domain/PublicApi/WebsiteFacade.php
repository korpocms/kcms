<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Website\Domain\Internal\AddMediaFailure;
use Kcms\Features\Website\Domain\Internal\Assembly\WebsiteAssembly;
use Kcms\Features\Website\Domain\Internal\CreatePageFailure;
use Kcms\Features\Website\Domain\Internal\DraftInvalid;
use Kcms\Features\Website\Domain\Internal\ListMediaFailure;
use Kcms\Features\Website\Domain\Internal\ListPagesFailure;
use Kcms\Features\Website\Domain\Internal\MediaInUse;
use Kcms\Features\Website\Domain\Internal\MediaUse;
use Kcms\Features\Website\Domain\Internal\PublishDraftFailure;
use Kcms\Features\Website\Domain\Internal\PublishedFailure as InternalPublishedFailure;
use Kcms\Features\Website\Domain\Internal\ReadDraftFailure;
use Kcms\Features\Website\Domain\Internal\ReadMediaFailure;
use Kcms\Features\Website\Domain\Internal\ReadPreviewFailure;
use Kcms\Features\Website\Domain\Internal\RemoveMediaRefused;
use Kcms\Features\Website\Domain\Internal\RemovePageFailure;
use Kcms\Features\Website\Domain\Internal\ResolveReferencesFailure;
use Kcms\Features\Website\Domain\Internal\SaveDraftFailure;
use Kcms\Features\Website\Domain\Internal\SaveDraftRefused;
use Kcms\Features\Website\Domain\Internal\WithdrawPageFailure;
use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\MediaImage;
use Kcms\Features\Website\Domain\Model\PageSummary;
use Kcms\Features\Website\Domain\Model\PageUse;
use Kcms\Features\Website\Domain\Model\Revision;
use Kcms\Features\Website\Domain\Model\Slug;
use Psr\Log\LoggerInterface;

/**
 * The public pages of the association (PRD 001, ADR 022). Every published
 * page is public. Editing, previewing, and deleting pages need
 * website.edit, publishing and unpublishing website.publish.
 */
final class WebsiteFacade
{
    private ?WebsiteAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly string $mediaDirectory,
    ) {}

    /**
     * The published page at the address below the root, or the homepage
     * for null. It is public: it is what every visitor sees.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function published(?string $slug): PageContent|PublishedFailure
    {
        $published = $this->assembly()->pages()->published($slug);
        if ($published instanceof InternalPublishedFailure) {
            return match ($published) {
                InternalPublishedFailure::NotFound => PublishedFailure::NotFound,
                InternalPublishedFailure::ContentUnreadable => PublishedFailure::ContentUnreadable,
                InternalPublishedFailure::DatabaseFailed => PublishedFailure::DatabaseFailed,
            };
        }

        return $this->content($published->slug, $published->isHomepage, $published->revision, includesUnpublished: false) ?? PublishedFailure::DatabaseFailed;
    }

    /**
     * The latest revision of the page at the address below the root,
     * whether or not it was ever published.
     */
    #[\NoDiscard]
    public function preview(string $slug): PageContent|PreviewFailure
    {
        if (null !== $this->security->require(WebsitePermission::Edit)) {
            return PreviewFailure::Denied;
        }
        $draft = $this->assembly()->pages()->preview($slug);
        if ($draft instanceof ReadPreviewFailure) {
            return match ($draft) {
                ReadPreviewFailure::NotFound => PreviewFailure::NotFound,
                ReadPreviewFailure::ContentUnreadable => PreviewFailure::ContentUnreadable,
                ReadPreviewFailure::DatabaseFailed => PreviewFailure::DatabaseFailed,
            };
        }

        return $this->content($draft->slug, $draft->isHomepage, $draft->revision, includesUnpublished: true) ?? PreviewFailure::DatabaseFailed;
    }

    /**
     * Every page with the state of its latest revision, by title.
     *
     * @return list<PageSummaryView>|ListFailure
     */
    #[\NoDiscard]
    public function list(): array|ListFailure
    {
        $denied = $this->security->require(WebsitePermission::Edit);
        if (null !== $denied) {
            return new ListDenied($denied->principalIsAnonymous);
        }
        $pages = $this->assembly()->pages()->list();
        if ($pages instanceof ListPagesFailure) {
            return match ($pages) {
                ListPagesFailure::DatabaseFailed => ListRefused::DatabaseFailed,
            };
        }

        return array_map(static fn (PageSummary $page): PageSummaryView => new PageSummaryView(
            $page->id,
            $page->slug,
            $page->title,
            $page->isHomepage,
            $page->latestRevision,
            $page->publishedRevision,
            $page->savedAt,
        ), $pages);
    }

    /**
     * The page with its latest revision and the block types to edit it.
     */
    #[\NoDiscard]
    public function page(string $pageId): PageDraftView|PageFailure
    {
        $denied = $this->security->require(WebsitePermission::Edit);
        if (null !== $denied) {
            return new PageDenied($denied->principalIsAnonymous);
        }
        $service = $this->assembly()->pages();
        $draft = $service->draft($pageId);
        if ($draft instanceof ReadDraftFailure) {
            return match ($draft) {
                ReadDraftFailure::UnknownPage => PageRefused::UnknownPage,
                ReadDraftFailure::ContentUnreadable => PageRefused::ContentUnreadable,
                ReadDraftFailure::DatabaseFailed => PageRefused::DatabaseFailed,
            };
        }

        return new PageDraftView(
            $pageId,
            $draft->slug->value,
            $draft->revision->title,
            $draft->isHomepage,
            $draft->revision->number,
            $draft->publishedNumber,
            self::blocks($draft->revision),
            array_map(BlockTypeView::of(...), $service->blockTypes()),
            $this->security->principal()->holds(WebsitePermission::Publish),
        );
    }

    /**
     * Adds an empty page that is not published.
     *
     * @return CreateFailure|string the ID of the page
     */
    #[\NoDiscard]
    public function create(string $title, string $slug): CreateFailure|string
    {
        $denied = $this->security->require(WebsitePermission::Edit);
        if (null !== $denied) {
            return new CreateDenied($denied->principalIsAnonymous);
        }
        $user = $this->security->principal()->user;
        if (null === $user) {
            return new CreateDenied(true);
        }
        $created = $this->assembly()->pages()->create($title, $slug, $user->value);
        if ($created instanceof CreatePageFailure) {
            return match ($created) {
                CreatePageFailure::TitleInvalid => CreateRefused::TitleInvalid,
                CreatePageFailure::SlugMalformed => CreateRefused::SlugMalformed,
                CreatePageFailure::SlugReserved => CreateRefused::SlugReserved,
                CreatePageFailure::SlugTaken => CreateRefused::SlugTaken,
                CreatePageFailure::RandomnessFailed => CreateRefused::RandomnessFailed,
                CreatePageFailure::DatabaseFailed => CreateRefused::DatabaseFailed,
            };
        }

        return $created;
    }

    /**
     * Saves the title and the blocks as the next revision of the page,
     * the new draft. Visitors see it once it is published.
     *
     * @param int              $baseRevision the number of the revision the changes are based on; a save based on
     *                                       another one than the latest is refused
     * @param list<BlockInput> $blocks
     *
     * @return int|SaveRevisionFailure the number of the saved revision
     */
    #[\NoDiscard]
    public function saveRevision(string $pageId, int $baseRevision, string $title, array $blocks): int|SaveRevisionFailure
    {
        $denied = $this->security->require(WebsitePermission::Edit);
        if (null !== $denied) {
            return new SaveRevisionDenied($denied->principalIsAnonymous);
        }
        $user = $this->security->principal()->user;
        if (null === $user) {
            return new SaveRevisionDenied(true);
        }
        $saved = $this->assembly()->pages()->save(
            $pageId,
            $baseRevision,
            $title,
            array_map(static fn (BlockInput $block): Block => new Block($block->id, $block->type, $block->values), $blocks),
            $user->value,
        );
        if ($saved instanceof SaveDraftFailure) {
            return match (true) {
                $saved instanceof DraftInvalid => self::invalid($saved),
                $saved instanceof SaveDraftRefused => match ($saved) {
                    SaveDraftRefused::UnknownPage => SaveRevisionRefused::UnknownPage,
                    SaveDraftRefused::Outdated => SaveRevisionRefused::Outdated,
                    SaveDraftRefused::ContentUnreadable => SaveRevisionRefused::ContentUnreadable,
                    SaveDraftRefused::RandomnessFailed => SaveRevisionRefused::RandomnessFailed,
                    SaveDraftRefused::DatabaseFailed => SaveRevisionRefused::DatabaseFailed,
                },
            };
        }

        return $saved;
    }

    /**
     * Shows visitors the revision of the page with the given number.
     */
    #[\NoDiscard]
    public function publish(string $pageId, int $revision): ?PublishFailure
    {
        $denied = $this->security->require(WebsitePermission::Publish);
        if (null !== $denied) {
            return new PublishDenied($denied->principalIsAnonymous);
        }
        $failure = $this->assembly()->pages()->publish($pageId, $revision);

        return match ($failure) {
            null => null,
            PublishDraftFailure::UnknownRevision => PublishRefused::UnknownRevision,
            PublishDraftFailure::DatabaseFailed => PublishRefused::DatabaseFailed,
        };
    }

    /**
     * Takes the page away from visitors; its revisions stay.
     */
    #[\NoDiscard]
    public function unpublish(string $pageId): ?UnpublishFailure
    {
        $denied = $this->security->require(WebsitePermission::Publish);
        if (null !== $denied) {
            return new UnpublishDenied($denied->principalIsAnonymous);
        }
        $failure = $this->assembly()->pages()->unpublish($pageId);

        return match ($failure) {
            null => null,
            WithdrawPageFailure::UnknownPage => UnpublishRefused::UnknownPage,
            WithdrawPageFailure::IsHomepage => UnpublishRefused::IsHomepage,
            WithdrawPageFailure::DatabaseFailed => UnpublishRefused::DatabaseFailed,
        };
    }

    /**
     * Deletes a page that is not published, with all its revisions.
     */
    #[\NoDiscard]
    public function delete(string $pageId): ?DeleteFailure
    {
        $denied = $this->security->require(WebsitePermission::Edit);
        if (null !== $denied) {
            return new DeleteDenied($denied->principalIsAnonymous);
        }
        $failure = $this->assembly()->pages()->delete($pageId);

        return match ($failure) {
            null => null,
            RemovePageFailure::UnknownPage => DeleteRefused::UnknownPage,
            RemovePageFailure::IsPublished => DeleteRefused::IsPublished,
            RemovePageFailure::IsHomepage => DeleteRefused::IsHomepage,
            RemovePageFailure::DatabaseFailed => DeleteRefused::DatabaseFailed,
        };
    }

    /**
     * Every image uploaded for the pages, newest first.
     *
     * @return list<MediaView>|MediaFailure
     */
    #[\NoDiscard]
    public function media(): array|MediaFailure
    {
        $denied = $this->security->require(WebsitePermission::Edit);
        if (null !== $denied) {
            return new MediaDenied($denied->principalIsAnonymous);
        }
        $images = $this->assembly()->media()->list();
        if ($images instanceof ListMediaFailure) {
            return match ($images) {
                ListMediaFailure::DatabaseFailed => MediaRefused::DatabaseFailed,
            };
        }

        return array_map(static fn (MediaUse $use): MediaView => self::mediaView($use->image, $use->pages), $images);
    }

    /**
     * Stores an uploaded image without any metadata. From then on, anyone
     * who knows its address can load it.
     *
     * @param string $clientName the name of the uploaded file
     */
    #[\NoDiscard]
    public function uploadMedia(string $clientName, string $temporaryPath): MediaView|UploadMediaFailure
    {
        $denied = $this->security->require(WebsitePermission::Edit);
        if (null !== $denied) {
            return new UploadMediaDenied($denied->principalIsAnonymous);
        }
        $user = $this->security->principal()->user;
        if (null === $user) {
            return new UploadMediaDenied(true);
        }
        $image = $this->assembly()->media()->add($temporaryPath, $clientName, $user->value);
        if ($image instanceof AddMediaFailure) {
            return match ($image) {
                AddMediaFailure::UnsupportedImage => UploadMediaRefused::UnsupportedImage,
                AddMediaFailure::TooLarge => UploadMediaRefused::TooLarge,
                AddMediaFailure::ProcessingUnavailable => UploadMediaRefused::ProcessingUnavailable,
                AddMediaFailure::RandomnessFailed => UploadMediaRefused::RandomnessFailed,
                AddMediaFailure::StorageFailed => UploadMediaRefused::StorageFailed,
                AddMediaFailure::DatabaseFailed => UploadMediaRefused::DatabaseFailed,
            };
        }

        return self::mediaView($image, []);
    }

    /**
     * Deletes an image that no page shows in its published or latest
     * revision.
     */
    #[\NoDiscard]
    public function deleteMedia(string $imageId): ?DeleteMediaFailure
    {
        $denied = $this->security->require(WebsitePermission::Edit);
        if (null !== $denied) {
            return new DeleteMediaDenied($denied->principalIsAnonymous);
        }
        $failure = $this->assembly()->media()->remove($imageId);
        if (null === $failure) {
            return null;
        }

        return match (true) {
            $failure instanceof MediaInUse => new DeleteMediaInUse(array_map(MediaPageView::of(...), $failure->pages)),
            $failure instanceof RemoveMediaRefused => match ($failure) {
                RemoveMediaRefused::UnknownImage => DeleteMediaRefused::UnknownImage,
                RemoveMediaRefused::DatabaseFailed => DeleteMediaRefused::DatabaseFailed,
            },
        };
    }

    /**
     * The file of an image. It is public, as the pages that show it are;
     * its ID cannot be guessed.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function mediaFile(string $imageId, MediaSize $size): MediaFile|MediaFileFailure
    {
        $library = $this->assembly()->media();
        $image = $library->find($imageId);
        if ($image instanceof ReadMediaFailure) {
            return match ($image) {
                ReadMediaFailure::UnknownImage => MediaFileFailure::UnknownImage,
                ReadMediaFailure::DatabaseFailed => MediaFileFailure::DatabaseFailed,
            };
        }

        return new MediaFile($library->path($image, $size->imageSize()), $image->mime, $image->id.'-'.$size->value);
    }

    /**
     * @param list<PageUse> $pages
     */
    private static function mediaView(MediaImage $image, array $pages): MediaView
    {
        return new MediaView($image->id, $image->name, $image->width, $image->height, array_map(MediaPageView::of(...), $pages));
    }

    /**
     * @return null|PageContent null if the images and pages it names cannot be read
     */
    private function content(Slug $slug, bool $isHomepage, Revision $revision, bool $includesUnpublished): ?PageContent
    {
        $resolved = $this->assembly()->references()->resolve($revision, $includesUnpublished);

        return $resolved instanceof ResolveReferencesFailure ? null : new PageContent(
            $slug->value,
            $isHomepage,
            $revision->title,
            self::blocks($revision),
            array_map(PageImage::of(...), $resolved->images),
            $resolved->paths,
        );
    }

    /**
     * @return list<PageBlock>
     */
    private static function blocks(Revision $revision): array
    {
        return array_map(static fn (Block $block): PageBlock => new PageBlock($block->id, $block->type, new BlockValues($block->attributes)), $revision->blocks);
    }

    #[\NoDiscard]
    private static function invalid(DraftInvalid $invalid): SaveRevisionInvalid
    {
        $problems = null === $invalid->title ? [] : [new RevisionProblem(null, [], RevisionProblemKind::of($invalid->title))];
        foreach ($invalid->blocks as $problem) {
            $problems[] = new RevisionProblem($problem->blockIndex, $problem->path, RevisionProblemKind::of($problem->kind));
        }

        return new SaveRevisionInvalid($problems);
    }

    private function assembly(): WebsiteAssembly
    {
        return $this->assembly ??= new WebsiteAssembly($this->persistence, $this->clock, $this->logger, $this->mediaDirectory);
    }
}
