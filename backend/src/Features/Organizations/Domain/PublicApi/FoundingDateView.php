<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * The day an organization was founded: month is null without a known
 * month, and day is null without a known day.
 */
final readonly class FoundingDateView
{
    public function __construct(
        public int $year,
        public ?int $month,
        public ?int $day,
    ) {}
}
