<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Presentation\Html\Views\QuotesBlockState;
use Kcms\Features\Website\Presentation\Html\Views\QuoteState;

/**
 * Maps the values of a core/quotes/v1 block to its view.
 */
final readonly class QuotesBlock
{
    public const string TYPE = 'core/quotes/v1';

    public const string TEMPLATE = 'quotes-block.latte';

    public function __construct(private MarkdownRenderer $markdown) {}

    public function state(BlockValues $values): QuotesBlockState
    {
        $title = $values->text('title');

        return new QuotesBlockState('' === $title ? null : $title, array_map($this->quote(...), $values->entries('quotes')));
    }

    private function quote(BlockValues $entry): QuoteState
    {
        $position = $entry->text('position');

        return new QuoteState($this->markdown->render($entry->text('quote')), $entry->text('name'), '' === $position ? null : $position);
    }
}
