<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * An uploaded image for the editor to choose.
 */
final readonly class MediaView
{
    /**
     * @param string              $name  the name of the uploaded file
     * @param list<MediaPageView> $pages the pages that show it in their published or latest revision
     */
    public function __construct(
        public string $id,
        public string $name,
        public int $width,
        public int $height,
        public array $pages,
    ) {}
}
