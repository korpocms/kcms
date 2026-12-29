<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\PageSummary;
use Kcms\Features\Website\Domain\Ports\MediaByIdsFailure;
use Kcms\Features\Website\Domain\Ports\MediaStore;
use Kcms\Features\Website\Domain\Ports\PageStore;
use Kcms\Features\Website\Domain\Ports\SummariesFailure;

/**
 * Checks that the images and pages that blocks name exist, once
 * BlockValidator found nothing wrong with their values.
 */
final readonly class ReferenceValidator
{
    public function __construct(
        private BlockReferences $references,
        private MediaStore $media,
        private PageStore $pages,
    ) {}

    /**
     * @param list<Block> $blocks
     *
     * @return CheckReferencesFailure|list<BlockProblem>
     */
    #[\NoDiscard]
    public function problems(array $blocks): array|CheckReferencesFailure
    {
        $images = $this->references->images($blocks);
        $links = $this->references->pages($blocks);
        $knownImages = $this->media->byIds(array_map(static fn (BlockReference $image): string => $image->id, $images));
        $pages = [] === $links ? [] : $this->pages->summaries();
        if ($knownImages instanceof MediaByIdsFailure || $pages instanceof SummariesFailure) {
            return CheckReferencesFailure::DatabaseFailed;
        }
        $knownPages = array_map(static fn (PageSummary $page): string => $page->id, $pages);
        $problems = [];
        foreach ($images as $image) {
            if (!array_key_exists($image->id, $knownImages)) {
                $problems[] = new BlockProblem($image->blockIndex, $image->path, BlockProblemKind::ImageUnknown);
            }
        }
        foreach ($links as $link) {
            if (!in_array($link->id, $knownPages, true)) {
                $problems[] = new BlockProblem($link->blockIndex, $link->path, BlockProblemKind::PageUnknown);
            }
        }

        return $problems;
    }

    #[\NoDiscard]
    public function knowsImage(string $id): bool|KnowsImageFailure
    {
        $known = $this->media->byIds([$id]);

        return $known instanceof MediaByIdsFailure ? KnowsImageFailure::DatabaseFailed : array_key_exists($id, $known);
    }
}
