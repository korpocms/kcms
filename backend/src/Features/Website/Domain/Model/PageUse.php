<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * A page that shows an image in its published or latest revision.
 */
final readonly class PageUse
{
    /**
     * @param string $title the title of the latest revision
     */
    public function __construct(
        public string $pageId,
        public string $title,
    ) {}
}
