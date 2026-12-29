<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\MediaImage;

/**
 * What the values of a revision name and visitors can load.
 */
final readonly class ResolvedReferences
{
    /**
     * @param array<string, MediaImage> $images by ID
     * @param array<string, string>     $paths  the address below the root by the ID of the page, such as "/ueber-uns"
     */
    public function __construct(
        public array $images,
        public array $paths,
    ) {}
}
