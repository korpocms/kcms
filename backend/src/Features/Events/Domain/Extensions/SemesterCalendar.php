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
     * The semester each day, in the form YYYY-MM-DD, belongs to, by day.
     * Days before the first semester are left out.
     *
     * @param list<string> $days
     *
     * @return array<string, CalendarSemester>|SemestersFailure
     */
    #[\NoDiscard]
    public function semestersOn(array $days): array|SemestersFailure;
}
