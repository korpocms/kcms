<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * An image uploaded for the public pages.
 */
final readonly class MediaImage
{
    /**
     * @param string $name       the name of the uploaded file, for the editors to recognise it
     * @param int    $width      of the largest file, in pixels
     * @param int    $bytes      of all its files
     * @param string $uploadedBy the account that uploaded it
     */
    public function __construct(
        public string $id,
        public string $name,
        public string $mime,
        public int $width,
        public int $height,
        public int $bytes,
        public string $uploadedBy,
        public \DateTimeImmutable $uploadedAt,
    ) {}

    /**
     * The width of the file of the size, in pixels.
     */
    public function widthOf(ImageSize $size): int
    {
        return max(1, (int) round($this->width * min(1.0, $size->longestSide() / max($this->width, $this->height, 1))));
    }
}
