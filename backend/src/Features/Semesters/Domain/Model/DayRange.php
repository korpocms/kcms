<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * The days from the first to the last, both included, in the form
 * YYYY-MM-DD. Either end may be open (null).
 */
final readonly class DayRange
{
    public function __construct(
        public ?string $from,
        public ?string $to,
    ) {}
}
