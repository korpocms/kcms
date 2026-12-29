<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * Images whose arrangement follows their number.
 */
final readonly class GalleryBlockState
{
    /**
     * @param 'five'|'four'|'grid'|'one'|'three'|'two' $layout
     * @param list<PictureState>                       $pictures
     */
    public function __construct(
        public ?string $title,
        public string $layout,
        public array $pictures,
    ) {}
}
