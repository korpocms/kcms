<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Presentation\Html\Views\ImageTextBlockState;

/**
 * Maps the values of a core/image-text/v1 block to its view.
 */
final readonly class ImageTextBlock
{
    public const string TYPE = 'core/image-text/v1';

    public const string TEMPLATE = 'image-text-block.latte';

    public function __construct(private MarkdownRenderer $markdown) {}

    public function state(BlockValues $values, BlockContext $context): ImageTextBlockState
    {
        $title = $values->text('title');

        return new ImageTextBlockState(
            'imageRight' === $values->choice('layout'),
            '' === $title ? null : $title,
            $this->markdown->render($values->text('text')),
            $context->picture($values->image('image'), '(min-width: 51rem) 23rem, (min-width: 40rem) 50vw, 100vw'),
        );
    }
}
