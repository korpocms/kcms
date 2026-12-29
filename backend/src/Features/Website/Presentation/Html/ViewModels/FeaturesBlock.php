<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Presentation\Html\Views\FeaturesBlockState;
use Kcms\Features\Website\Presentation\Html\Views\FeatureState;

/**
 * Maps the values of a core/features/v1 block to its view.
 */
final readonly class FeaturesBlock
{
    public const string TYPE = 'core/features/v1';

    public const string TEMPLATE = 'features-block.latte';

    public function __construct(private MarkdownRenderer $markdown) {}

    public function state(BlockValues $values): FeaturesBlockState
    {
        $title = $values->text('title');
        $text = $values->text('text');

        return new FeaturesBlockState(
            'cards' === $values->choice('layout') ? 'cards' : 'icons',
            '' === $title ? null : $title,
            '' === $text ? null : $this->markdown->render($text),
            array_map($this->feature(...), $values->entries('features')),
        );
    }

    private function feature(BlockValues $feature): FeatureState
    {
        $text = $feature->text('text');

        return new FeatureState($feature->choice('icon'), $feature->text('title'), '' === $text ? null : $this->markdown->render($text));
    }
}
