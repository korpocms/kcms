<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * An image in the files a browser chooses from. Its width and height keep
 * its place free while it loads.
 */
final readonly class PictureState
{
    /**
     * @param string $src    the largest file
     * @param string $srcset every file with its width
     * @param string $sizes  how wide the page shows the image, for the browser's choice
     * @param string $alt    empty for a decorative image
     * @param bool   $isLazy whether it loads only when the visitor comes close to it
     */
    public function __construct(
        public string $src,
        public string $srcset,
        public string $sizes,
        public int $width,
        public int $height,
        public string $alt,
        public bool $isLazy,
    ) {}
}
