<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * One number with what it counts.
 */
final readonly class StatisticState
{
    /**
     * @param string $number as the author wrote it, such as "über 300"
     */
    public function __construct(
        public string $number,
        public string $label,
    ) {}
}
