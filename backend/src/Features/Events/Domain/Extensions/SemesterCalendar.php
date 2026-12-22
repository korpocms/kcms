<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Extensions;

/**
 * The semesters, for filtering events by semester. App implements it
 * with the feature that owns semesters, which this feature does not know
 * (ADR 001); that feature may check permissions of its own.
 */
interface SemesterCalendar
{
    /**
     * @return list<CalendarSemester>|SemestersFailure newest first
     */
    #[\NoDiscard]
    public function semesters(): array|SemestersFailure;
}
