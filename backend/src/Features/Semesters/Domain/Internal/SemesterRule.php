<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Features\Semesters\Domain\Model\Semester;

/**
 * The one rule that places a day in a semester (PRD 005): a semester
 * lasts from its start until the next semester starts.
 */
final class SemesterRule
{
    /**
     * The semester the day, in the form YYYY-MM-DD, belongs to; null
     * before the first semester.
     *
     * @param list<Semester> $semesters newest first
     */
    public static function semesterOn(array $semesters, string $day): ?Semester
    {
        return array_find($semesters, static fn (Semester $semester): bool => $semester->startsOn <= $day);
    }
}
