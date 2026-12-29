<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * One card: an image above a title and an optional text.
 */
final readonly class ImageCardState
{
    /**
     * @param null|PictureState $picture null if the image was deleted
     * @param null|Html         $text    null without a text
     */
    public function __construct(
        public ?PictureState $picture,
        public string $title,
        public ?Html $text,
    ) {}
}
