<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Presentation\Html\Views\HeroBlockState;

/**
 * Maps the values of a core/hero/v1 block to its view.
 */
final readonly class HeroBlock
{
    public const string TYPE = 'core/hero/v1';

    public const string TEMPLATE = 'hero-block.latte';

    public function __construct(private MarkdownRenderer $markdown) {}

    public function state(BlockValues $values, BlockContext $context): HeroBlockState
    {
        $layout = match ($values->choice('layout')) {
            'imageBelow' => 'image-below',
            'imageRight' => 'image-right',
            default => 'centered',
        };
        $picture = $context->picture($values->image('image'), match ($layout) {
            'centered' => '12rem',
            'image-below' => '(min-width: 84rem) 81rem, 100vw',
            'image-right' => '(min-width: 84rem) 39rem, (min-width: 48rem) 50vw, 100vw',
        });
        $text = $values->text('text');

        return new HeroBlockState(
            // Without its image, the other arrangements would leave a gap.
            null === $picture ? 'centered' : $layout,
            $values->text('title'),
            $context->isFirst,
            '' === $text ? null : $this->markdown->render($text),
            array_values(array_filter([$context->link($values->link('primaryLink')), $context->link($values->link('secondaryLink'))])),
            $picture,
        );
    }
}
