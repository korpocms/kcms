<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\TextMatching\PublicApi\TextNormalizer;
use Kcms\Features\Semesters\Domain\Model\SemesterText;

/**
 * The common ways to write a semester, so a query finds a name however
 * the club wrote it (PRD 011): WS, WiSe, Winter, and Wintersemester mean
 * the same, as do SS, SoSe, Sommer, and Sommersemester; 17/18, 2017/18,
 * and 2017/2018 mean the same year pair; and a year such as 2018 also
 * finds the pair that ends in it, such as WS 2017/18.
 */
final class SemesterSpellings
{
    /** Spellings of one semester type, normalized. */
    private const array TYPES = [
        ['ws', 'wise', 'winter', 'wintersemester'],
        ['ss', 'sose', 'sommer', 'sommersemester'],
    ];

    private function __construct() {}

    /**
     * A word that a name must contain: as typed anywhere, or another
     * spelling.
     */
    public static function included(string $word): SemesterText
    {
        return new SemesterText(self::types($word), array_values(array_unique([$word, ...self::years($word)])));
    }

    /**
     * A word that a name must not contain: as typed at a word start, or
     * another spelling.
     */
    public static function excluded(string $word): SemesterText
    {
        return new SemesterText([$word, ...self::types($word)], array_values(array_diff(self::years($word), [$word])));
    }

    /**
     * The other spellings of a semester type, compared at word starts:
     * inside a word, "ss" would also find "Jubiläumssemester".
     *
     * @return list<string>
     */
    private static function types(string $word): array
    {
        $normalized = TextNormalizer::normalize($word);
        foreach (self::TYPES as $spellings) {
            if (in_array($normalized, $spellings, true)) {
                return array_values(array_diff($spellings, [$normalized]));
            }
        }

        return [];
    }

    /**
     * The other spellings of a year pair, or for a four-digit year the
     * end of the pair that ends in it.
     *
     * @return list<string>
     */
    private static function years(string $word): array
    {
        if (1 === preg_match('/^\d{4}$/', $word)) {
            return ['/'.substr($word, 2)];
        }
        if (1 !== preg_match('/^(\d{2}|\d{4})\/(\d{2}|\d{4})$/', $word, $match)) {
            return [];
        }
        $first = self::fullYear($match[1]);
        $second = $first + 1;
        if (!in_array($match[2], [(string) $second, substr((string) $second, 2)], true)) {
            return [];
        }

        return [substr((string) $first, 2).'/'.substr((string) $second, 2), "{$first}/{$second}"];
    }

    // ponytail: fixed pivot without a clock; two-digit years from 70 on read as 19xx, move it before 2070.
    private static function fullYear(string $year): int
    {
        $number = (int) $year;
        if (4 === strlen($year)) {
            return $number;
        }

        return $number < 70 ? 2000 + $number : 1900 + $number;
    }
}
