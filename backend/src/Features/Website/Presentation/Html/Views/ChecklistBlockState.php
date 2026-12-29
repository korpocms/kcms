<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * Points with a check mark, with an optional text, button, and image.
 */
final readonly class ChecklistBlockState
{
    /**
     * @param null|Html         $text    null without a text
     * @param list<string>      $points
     * @param null|LinkState    $link    null without a button
     * @param null|PictureState $picture null without an image or if it was deleted
     */
    public function __construct(
        public ?string $title,
        public ?Html $text,
        public array $points,
        public ?LinkState $link,
        public ?PictureState $picture,
    ) {}
}
