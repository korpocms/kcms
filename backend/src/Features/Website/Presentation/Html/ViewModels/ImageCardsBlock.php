<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Presentation\Html\Views\ImageCardsBlockState;
use Kcms\Features\Website\Presentation\Html\Views\ImageCardState;

/**
 * Maps the values of a core/image-cards/v1 block to its view.
 */
final readonly class ImageCardsBlock
{
    public const string TYPE = 'core/image-cards/v1';

    public const string TEMPLATE = 'image-cards-block.latte';

    public function __construct(private MarkdownRenderer $markdown) {}

    public function state(BlockValues $values, BlockContext $context): ImageCardsBlockState
    {
        $title = $values->text('title');

        return new ImageCardsBlockState(
            '' === $title ? null : $title,
            array_map(fn (BlockValues $card): ImageCardState => $this->card($card, $context), $values->entries('cards')),
        );
    }

    private function card(BlockValues $card, BlockContext $context): ImageCardState
    {
        $text = $card->text('text');

        return new ImageCardState(
            $context->picture($card->image('image'), '(min-width: 64rem) 20rem, (min-width: 40rem) 50vw, 100vw'),
            $card->text('title'),
            '' === $text ? null : $this->markdown->render($text),
        );
    }
}
