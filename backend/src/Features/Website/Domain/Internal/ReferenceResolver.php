<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\Revision;
use Kcms\Features\Website\Domain\Ports\MediaByIdsFailure;
use Kcms\Features\Website\Domain\Ports\MediaStore;
use Kcms\Features\Website\Domain\Ports\PageStore;
use Kcms\Features\Website\Domain\Ports\SummariesFailure;

/**
 * Looks up the images and pages that a revision names. What no longer
 * exists is left out.
 */
final readonly class ReferenceResolver
{
    public function __construct(
        private BlockReferences $references,
        private MediaStore $media,
        private PageStore $pages,
    ) {}

    /**
     * @param bool $includesUnpublished whether links to pages that visitors cannot see count, as in a preview
     */
    #[\NoDiscard]
    public function resolve(Revision $revision, bool $includesUnpublished): ResolvedReferences|ResolveReferencesFailure
    {
        $imageIds = self::ids($this->references->images($revision->blocks));
        if (null !== $revision->seo->image) {
            $imageIds[] = $revision->seo->image->id;
        }
        $images = [] === $imageIds ? [] : $this->media->byIds(array_values(array_unique($imageIds)));
        $pages = [] === $this->references->pages($revision->blocks) ? [] : $this->pages->summaries();
        if ($images instanceof MediaByIdsFailure || $pages instanceof SummariesFailure) {
            return ResolveReferencesFailure::DatabaseFailed;
        }
        $paths = [];
        foreach ($pages as $page) {
            if ($includesUnpublished || null !== $page->publishedRevision) {
                $paths[$page->id] = $page->isHomepage ? '/' : '/'.$page->slug;
            }
        }

        return new ResolvedReferences($images, $paths);
    }

    /**
     * @param list<BlockReference> $references
     *
     * @return list<string>
     */
    private static function ids(array $references): array
    {
        return array_values(array_unique(array_map(static fn (BlockReference $reference): string => $reference->id, $references)));
    }
}
