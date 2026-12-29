<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Presentation\Html\Views\FaqBlockState;
use Kcms\Features\Website\Presentation\Html\Views\FaqEntryState;

/**
 * Maps the values of a core/faq/v1 block to its view.
 */
final readonly class FaqBlock
{
    public const string TYPE = 'core/faq/v1';

    public const string TEMPLATE = 'faq-block.latte';

    public function __construct(private MarkdownRenderer $markdown) {}

    public function state(BlockValues $values, BlockContext $context): FaqBlockState
    {
        $title = $values->text('title');

        return new FaqBlockState(
            '' === $title ? null : $title,
            array_map(
                fn (BlockValues $entry): FaqEntryState => new FaqEntryState($entry->text('question'), $this->markdown->render($entry->text('answer'))),
                $values->entries('entries'),
            ),
            $context->picture($values->image('image'), BlockContext::HALF_WIDTH),
        );
    }
}
