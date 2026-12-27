<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\Internal;

use Kcms\Features\Birthdays\Domain\Extensions\BirthDateEntry;
use Kcms\Features\Birthdays\Domain\Model\Birthday;

/**
 * The birthdays worth showing: every tenth from 30 to 50, every fifth
 * from 50 to 80, and every one from 80 on.
 */
final class Milestones
{
    public static function isMilestone(int $age): bool
    {
        return match (true) {
            $age >= 80 => true,
            $age >= 50 => 0 === $age % 5,
            $age >= 30 => 0 === $age % 10,
            default => false,
        };
    }

    /**
     * The birthdays from from to before to, each YYYY-MM-DD, oldest
     * first: only the milestones, or all. Who was born on 29 February has
     * the birthday on 28 February in other years.
     *
     * @param list<BirthDateEntry> $members
     *
     * @return list<Birthday>
     */
    public static function between(array $members, string $from, string $to, bool $milestonesOnly = true): array
    {
        $birthdays = [];
        foreach ($members as $member) {
            [$year, $month, $day] = array_map(intval(...), explode('-', $member->birthDate));
            for ($current = (int) substr($from, 0, 4); $current <= (int) substr($to, 0, 4); ++$current) {
                $date = sprintf('%04d-%02d-%02d', $current, $month, checkdate($month, $day, $current) ? $day : $day - 1);
                $age = $current - $year;
                if ($date >= $from && $date < $to && $age > 0 && (!$milestonesOnly || self::isMilestone($age))) {
                    $birthdays[] = new Birthday($member->memberId, $member->name, $date, $age);
                }
            }
        }
        usort($birthdays, static fn (Birthday $a, Birthday $b): int => [$a->date, $a->name] <=> [$b->date, $b->name]);

        return $birthdays;
    }
}
