<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

/**
 * The last segment of an event's page address, such as
 * 2027-01-16-weihnachtskneipe: the first day and the title in lower-case
 * ASCII (ADR 021, ADR 038).
 */
final class Slug
{
    private const int MAX_TITLE_LENGTH = 200;

    private function __construct() {}

    /**
     * @param string $day the first day, in the form YYYY-MM-DD
     */
    public static function of(string $day, string $title): string
    {
        $ascii = strtr(mb_strtolower($title), ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss']);
        $words = trim(substr((string) preg_replace('/[^a-z0-9]+/', '-', $ascii), 0, self::MAX_TITLE_LENGTH), '-');

        return '' === $words ? $day : $day.'-'.$words;
    }

    /**
     * The slug with a number that tells it from taken ones, from 2 on.
     */
    public static function numbered(string $slug, int $number): string
    {
        return $slug.'-'.$number;
    }
}
