<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\PageUse;

/**
 * Pages show the image in their published or latest revision.
 */
final readonly class MediaInUse implements RemoveMediaFailure
{
    /**
     * @param non-empty-list<PageUse> $pages
     */
    public function __construct(public array $pages) {}
}
