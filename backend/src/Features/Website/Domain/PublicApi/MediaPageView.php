<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Features\Website\Domain\Model\PageUse;

/**
 * A page that shows an image, by the title of its latest revision.
 */
final readonly class MediaPageView
{
    public function __construct(
        public string $id,
        public string $title,
    ) {}

    public static function of(PageUse $use): self
    {
        return new self($use->pageId, $use->title);
    }
}
