<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * The hero block: a title with text, buttons, and an image. As the first
 * block of a page its title is the h1 of the page.
 */
final readonly class HeroBlockState
{
    /**
     * @param 'centered'|'image-below'|'image-right' $layout
     * @param null|Html                              $text   null without a text
     * @param list<LinkState>                        $links
     */
    public function __construct(
        public string $layout,
        public string $title,
        public bool $isPageHeading,
        public ?Html $text,
        public array $links,
        public ?PictureState $picture,
    ) {}
}
