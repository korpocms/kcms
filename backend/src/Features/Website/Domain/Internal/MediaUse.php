<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\MediaImage;
use Kcms\Features\Website\Domain\Model\PageUse;

/**
 * An image with the pages that show it.
 */
final readonly class MediaUse
{
    /**
     * @param list<PageUse> $pages
     */
    public function __construct(
        public MediaImage $image,
        public array $pages,
    ) {}
}
