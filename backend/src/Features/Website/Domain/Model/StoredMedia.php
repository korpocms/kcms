<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * The files written for an image: their type, the size of the largest in
 * pixels, and the bytes of all of them.
 */
final readonly class StoredMedia
{
    /**
     * @param string $mime "image/png" for an image with transparent parts, else "image/jpeg"
     */
    public function __construct(
        public string $mime,
        public int $width,
        public int $height,
        public int $bytes,
    ) {}
}
