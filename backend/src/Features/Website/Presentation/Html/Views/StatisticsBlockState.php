<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * Large numbers beside each other, each with what it counts.
 */
final readonly class StatisticsBlockState
{
    /**
     * @param list<StatisticState> $statistics
     */
    public function __construct(
        public ?string $title,
        public array $statistics,
    ) {}
}
