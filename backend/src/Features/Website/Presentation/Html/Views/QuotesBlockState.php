<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * Quotes in a row that scrolls sideways if it is wider than the page.
 */
final readonly class QuotesBlockState
{
    /**
     * @param list<QuoteState> $quotes
     */
    public function __construct(
        public ?string $title,
        public array $quotes,
    ) {}
}
