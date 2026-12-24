<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Model;

/**
 * The files written for a photo: the size of the stored original in
 * pixels, and the bytes of all its files.
 */
final readonly class StoredImage
{
    public function __construct(
        public int $width,
        public int $height,
        public int $size,
    ) {}
}
