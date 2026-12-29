<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Features\Website\Domain\Model\MediaImage;

/**
 * An image that a page shows, with what a browser needs to reserve its
 * space and to choose the smallest file that is sharp enough.
 */
final readonly class PageImage
{
    /**
     * @param int                          $width  in pixels, as of the largest file
     * @param non-empty-array<string, int> $widths the width of each file in pixels, by the value of its MediaSize
     */
    private function __construct(
        public string $id,
        public int $width,
        public int $height,
        public array $widths,
    ) {}

    public static function of(MediaImage $image): self
    {
        $widths = [];
        foreach (MediaSize::cases() as $size) {
            $widths[$size->value] = $image->widthOf($size->imageSize());
        }

        return new self($image->id, $image->width, $image->height, $widths);
    }
}
