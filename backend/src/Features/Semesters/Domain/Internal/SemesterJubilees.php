<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Semesters\Domain\Extensions\DirectoryMembership;
use Kcms\Features\Semesters\Domain\Model\Jubilee;
use Kcms\Features\Semesters\Domain\Model\Semester;

/**
 * The Semesterjubiläen (PRD 005): members whose membership reaches a
 * round number of semesters, the fifth and every tenth (5, 10, 20, 30, …),
 * in the current or the next recorded semester. The count runs from the semester the
 * member joined in up to and including that semester, counting the
 * recorded semesters. Who joined before the first recorded semester also
 * gets the semesters before it, assumed to last six months each, counted
 * back from its start. Members who left or died on or before today, or
 * for the next semester on or before its start, are left out, as are
 * those without a day of joining.
 */
final class SemesterJubilees
{
    /**
     * @param list<Semester>            $semesters newest first
     * @param list<DirectoryMembership> $members   ordered for display
     * @param string                    $today     YYYY-MM-DD
     *
     * @return list<array{Semester, list<Jubilee>}> the current semester, then the next if recorded; the members by count, highest first
     */
    public static function of(array $semesters, array $members, string $today): array
    {
        $oldestFirst = array_reverse($semesters);
        $current = self::indexOn($oldestFirst, $today);
        if (null === $current) {
            return [];
        }
        $result = [];
        foreach (array_slice($oldestFirst, $current, 2, true) as $index => $semester) {
            $jubilees = [];
            foreach ($members as $member) {
                if (null === $member->joinedOn || self::isFormerOn($member, max($today, $semester->startsOn))) {
                    continue;
                }
                $count = self::count($oldestFirst, $member->joinedOn, $index);
                if (5 === $count || ($count > 0 && 0 === $count % 10)) {
                    $jubilees[] = new Jubilee($member->id, $member->name, $count);
                }
            }
            // Stable, so equal counts keep the display order of the members.
            usort($jubilees, static fn (Jubilee $a, Jubilee $b): int => $b->semesterCount <=> $a->semesterCount);
            $result[] = [$semester, $jubilees];
        }

        return $result;
    }

    /**
     * How many semesters the membership counts in the semester at target:
     * from the semester of the joining day up to and including it, 0 if
     * the member joins later.
     *
     * @param list<Semester> $oldestFirst
     */
    private static function count(array $oldestFirst, string $joinedOn, int $target): int
    {
        $joined = self::indexOn($oldestFirst, $joinedOn);
        if (null !== $joined) {
            return max(0, $target - $joined + 1);
        }
        // ponytail: six-month steps assume two semesters a year before the records begin.
        $first = \DateTimeImmutable::createFromFormat('!Y-m-d', $oldestFirst[0]->startsOn, new \DateTimeZone('UTC'));
        if (false === $first) {
            throw new Unrecoverable('a semester starts on a date in the form YYYY-MM-DD: the API checks it and the column is a DATE');
        }
        $unrecorded = 0;
        while (self::monthsBefore($first, 6 * $unrecorded) > $joinedOn) {
            ++$unrecorded;
        }

        return $unrecorded + $target + 1;
    }

    /**
     * The index of the semester the day belongs to, the latest that
     * started on or before it, or null before the first.
     *
     * @param list<Semester> $oldestFirst
     */
    private static function indexOn(array $oldestFirst, string $day): ?int
    {
        $found = null;
        foreach ($oldestFirst as $index => $semester) {
            if ($semester->startsOn <= $day) {
                $found = $index;
            }
        }

        return $found;
    }

    /**
     * The day the given number of months before start, YYYY-MM-DD, on the
     * same day of the month or the month's last day if it is shorter, so
     * a start on the 31st does not drift into the next month.
     */
    private static function monthsBefore(\DateTimeImmutable $start, int $months): string
    {
        $index = 12 * (int) $start->format('Y') + (int) $start->format('n') - 1 - $months;
        $month = $start->setDate(intdiv($index, 12), $index % 12 + 1, 1);

        return $month->format('Y-m-').sprintf('%02d', min((int) $start->format('j'), (int) $month->format('t')));
    }

    private static function isFormerOn(DirectoryMembership $member, string $day): bool
    {
        return (null !== $member->leftAt && $member->leftAt <= $day) || (null !== $member->diedAt && $member->diedAt <= $day);
    }
}
