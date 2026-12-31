<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Internal;

/**
 * The last segment of a Chargiertermin's page address, such as
 * 2027-05-15-125-stiftungsfest: the day and the name in lower-case ASCII,
 * as for events (ADR 021, ADR 038).
 */
final class Slug
{
    private const int MAX_NAME_LENGTH = 200;

    private function __construct() {}

    /**
     * @param string $day the day, in the form YYYY-MM-DD
     */
    public static function of(string $day, string $name): string
    {
        $ascii = strtr(mb_strtolower($name), ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss']);
        $words = trim(substr((string) preg_replace('/[^a-z0-9]+/', '-', $ascii), 0, self::MAX_NAME_LENGTH), '-');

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
