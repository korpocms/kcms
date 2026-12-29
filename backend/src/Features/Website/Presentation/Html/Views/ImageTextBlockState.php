<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * An image beside a text with an optional heading.
 */
final readonly class ImageTextBlockState
{
    /**
     * @param null|PictureState $picture null if the image was deleted
     */
    public function __construct(
        public bool $isImageRight,
        public ?string $title,
        public Html $text,
        public ?PictureState $picture,
    ) {}
}
