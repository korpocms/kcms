<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Extensions;

/**
 * A semester from its first to its last day, both in the form YYYY-MM-DD.
 * The newest semester has no last day: it is open.
 */
final readonly class CalendarSemester
{
    public function __construct(
        public string $id,
        public string $displayName,
        public string $startsOn,
        public ?string $endsOn,
    ) {}
}
