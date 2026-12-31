<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Model;

/**
 * A semester of the calendar, not one that the own Verbindung keeps: its
 * year and S for summer or W for winter, such as 2014S for SoSe 2014 and
 * 2014W for WS 2014/15. The values sort by time.
 */
final readonly class Semester
{
    /** The first year a member can choose (PRD 017). */
    public const int MIN_YEAR = 1945;

    // ponytail: a fixed end instead of next year, which needs a clock; only the app offers no later semester.
    public const int MAX_YEAR = 2100;

    private function __construct(public string $value) {}

    #[\NoDiscard]
    public static function parse(string $input): ParseSemesterFailure|self
    {
        if (1 !== preg_match('/^[0-9]{4}[SW]$/D', $input)) {
            return ParseSemesterFailure::Malformed;
        }
        $year = (int) substr($input, 0, 4);

        return $year < self::MIN_YEAR || $year > self::MAX_YEAR ? ParseSemesterFailure::OutOfRange : new self($input);
    }

    public function isAfter(self $other): bool
    {
        return strcmp($this->value, $other->value) > 0;
    }
}
