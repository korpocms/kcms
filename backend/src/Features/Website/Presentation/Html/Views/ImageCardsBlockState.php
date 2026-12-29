<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * Cards beside each other. Their titles are one level below the heading
 * of the block, or on its level if it has none.
 */
final readonly class ImageCardsBlockState
{
    /**
     * @param list<ImageCardState> $cards
     */
    public function __construct(
        public ?string $title,
        public array $cards,
    ) {}
}
