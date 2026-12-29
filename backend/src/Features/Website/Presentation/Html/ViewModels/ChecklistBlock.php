<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Presentation\Html\Views\ChecklistBlockState;

/**
 * Maps the values of a core/checklist/v1 block to its view.
 */
final readonly class ChecklistBlock
{
    public const string TYPE = 'core/checklist/v1';

    public const string TEMPLATE = 'checklist-block.latte';

    public function __construct(private MarkdownRenderer $markdown) {}

    public function state(BlockValues $values, BlockContext $context): ChecklistBlockState
    {
        $title = $values->text('title');
        $text = $values->text('text');

        return new ChecklistBlockState(
            '' === $title ? null : $title,
            '' === $text ? null : $this->markdown->render($text),
            array_map(static fn (BlockValues $entry): string => $entry->text('point'), $values->entries('points')),
            $context->link($values->link('link')),
            $context->picture($values->image('image'), BlockContext::HALF_WIDTH),
        );
    }
}
