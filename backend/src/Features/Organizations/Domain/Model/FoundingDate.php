<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * The day an organization was founded (PRD 015), of which only the year
 * is required: month is null without a known month, and day is null
 * without a known day.
 */
final readonly class FoundingDate
{
    public function __construct(
        public int $year,
        public ?int $month,
        public ?int $day,
    ) {}
}
