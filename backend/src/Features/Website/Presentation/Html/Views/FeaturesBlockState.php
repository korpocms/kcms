<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * Features beside each other, each with an icon: beside its text, or
 * above it in a card.
 */
final readonly class FeaturesBlockState
{
    /**
     * @param 'cards'|'icons'    $layout
     * @param null|Html          $text     null without a text
     * @param list<FeatureState> $features
     */
    public function __construct(
        public string $layout,
        public ?string $title,
        public ?Html $text,
        public array $features,
    ) {}
}
