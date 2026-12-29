<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * One feature: an icon with a title and an optional text.
 */
final readonly class FeatureState
{
    /**
     * @param string    $icon the name of a drawing in icon.latte
     * @param null|Html $text null without a text
     */
    public function __construct(
        public string $icon,
        public string $title,
        public ?Html $text,
    ) {}
}
