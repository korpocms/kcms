<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * The days from the first to the last, both included, in the form
 * YYYY-MM-DD, of the date a field names. Either end may be open (null).
 */
final readonly class DateRange
{
    public function __construct(
        public DateField $field,
        public ?string $from = null,
        public ?string $to = null,
    ) {}
}
