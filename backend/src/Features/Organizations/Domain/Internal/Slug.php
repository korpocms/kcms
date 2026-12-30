<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal;

/**
 * The last segment of an organization's page address, such as
 * askania-burgundia-bonn: its name and city in lower-case ASCII (PRD 015).
 */
final class Slug
{
    private const int MAX_LENGTH = 200;

    /** The slug of a name and city without a single letter or digit. */
    private const string FALLBACK = 'korporation';

    private function __construct() {}

    public static function of(string $name, string $city): string
    {
        $ascii = strtr(mb_strtolower($name.' '.$city), ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss']);
        $words = trim(substr((string) preg_replace('/[^a-z0-9]+/', '-', $ascii), 0, self::MAX_LENGTH), '-');

        return '' === $words ? self::FALLBACK : $words;
    }

    /**
     * The slug with a number that tells it from taken ones, from 2 on,
     * shortened so that it stays within the maximum length.
     */
    public static function numbered(string $slug, int $number): string
    {
        $suffix = '-'.$number;

        return rtrim(substr($slug, 0, self::MAX_LENGTH - strlen($suffix)), '-').$suffix;
    }
}
