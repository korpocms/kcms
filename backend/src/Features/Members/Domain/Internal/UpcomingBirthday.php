<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

/**
 * The next birthday of someone born on a day, if it falls within a week.
 */
final class UpcomingBirthday
{
    /** Today and the six days after it. */
    public const int DAYS = 7;

    /**
     * The day of the next birthday, YYYY-MM-DD, from today on within
     * DAYS days, or null. Who was born on 29 February has the birthday on
     * 28 February in other years.
     */
    public static function within(string $birthDate, string $today): ?string
    {
        [, $month, $day] = array_map(intval(...), explode('-', $birthDate));
        [$year, $todayMonth, $todayDay] = array_map(intval(...), explode('-', $today));
        // gmmktime rolls a day past the month's end into the next month.
        $endTime = gmmktime(0, 0, 0, $todayMonth, $todayDay + self::DAYS, $year);
        if (false === $endTime) {
            return null;
        }
        $end = gmdate('Y-m-d', $endTime);
        // The week can reach into the next year, such as in late December.
        foreach ([$year, $year + 1] as $current) {
            $date = sprintf('%04d-%02d-%02d', $current, $month, checkdate($month, $day, $current) ? $day : $day - 1);
            if ($date >= $today && $date < $end) {
                return $date;
            }
        }

        return null;
    }
}
