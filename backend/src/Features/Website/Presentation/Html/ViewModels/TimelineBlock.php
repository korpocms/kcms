<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Presentation\Html\Views\TimelineBlockState;
use Kcms\Features\Website\Presentation\Html\Views\TimelineEntryState;

/**
 * Maps the values of a core/timeline/v1 block to its view.
 */
final readonly class TimelineBlock
{
    public const string TYPE = 'core/timeline/v1';

    public const string TEMPLATE = 'timeline-block.latte';

    public function __construct(private MarkdownRenderer $markdown) {}

    public function state(BlockValues $values): TimelineBlockState
    {
        $title = $values->text('title');

        return new TimelineBlockState('' === $title ? null : $title, array_map($this->entry(...), $values->entries('entries')));
    }

    private function entry(BlockValues $entry): TimelineEntryState
    {
        $text = $entry->text('text');

        return new TimelineEntryState($entry->text('date'), $entry->text('title'), '' === $text ? null : $this->markdown->render($text));
    }
}
