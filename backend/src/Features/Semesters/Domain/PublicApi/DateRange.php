<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * The days from the first to the last, both included, in the form
 * YYYY-MM-DD. Either end may be open (null).
 */
final readonly class DateRange
{
    public function __construct(
        public ?string $from = null,
        public ?string $to = null,
    ) {}
}
