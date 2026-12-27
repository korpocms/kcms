<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\TextMatching\PublicApi\TextNormalizer;
use Kcms\Core\TextMatching\PublicApi\WordMatch;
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
     * The text, or the first of its other spellings that the name contains
     * when the text itself does not occur in it, for scoring and
     * highlighting in the spelling the name uses.
     */
    public static function inName(string $name, string $text): string
    {
        foreach ([$text, ...self::included($text)->spellings()] as $spelling) {
            if (null !== WordMatch::of([$name], [$spelling])) {
                return $spelling;
            }
        }

        return $text;
    }

    /**
     * A filter value with every type as WS or SS and every year pair
     * written alike, such as "ws 17/18" for "WiSe 17/18", to resolve
     * against writings(). A pair keeps the year length it was typed in,
     * so no century needs guessing.
     */
    public static function canonical(string $value): string
    {
        return self::rewritten($value, null);
    }

    /**
     * The ways a semester name is compared with a canonical filter value:
     * as written, and with canonical types and year pairs in full and in
     * short, so "Winter 18" finds both WS 2017/18 and WS 2018/19.
     *
     * @return list<string>
     */
    public static function writings(string $name): array
    {
        return array_values(array_unique([$name, self::rewritten($name, true), self::rewritten($name, false)]));
    }

    /**
     * @param ?bool $fullYears null keeps each pair's typed year length
     */
    private static function rewritten(string $text, ?bool $fullYears): string
    {
        $tokens = preg_split('/\s+/u', trim($text)) ?: [];

        return implode(' ', array_map(static function (string $token) use ($fullYears): string {
            $type = self::typeOf($token);
            if (null !== $type) {
                return $type[0];
            }
            $pair = self::pairOf($token);
            if (null === $pair) {
                return $token;
            }

            return ($fullYears ?? 4 === strpos($token, '/')) ? "{$pair[0]}/{$pair[1]}" : substr((string) $pair[0], 2).'/'.substr((string) $pair[1], 2);
        }, $tokens));
    }

    /**
     * The other spellings of a semester type, compared at word starts:
     * inside a word, "ss" would also find "Jubiläumssemester".
     *
     * @return list<string>
     */
    private static function types(string $word): array
    {
        return array_values(array_diff(self::typeOf($word) ?? [], [TextNormalizer::normalize($word)]));
    }

    /**
     * Every spelling of the word's semester type, or null if it names
     * none.
     *
     * @return ?non-empty-list<string>
     */
    private static function typeOf(string $word): ?array
    {
        $normalized = TextNormalizer::normalize($word);
        foreach (self::TYPES as $spellings) {
            if (in_array($normalized, $spellings, true)) {
                return $spellings;
            }
        }

        return null;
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
        $pair = self::pairOf($word);

        return null === $pair ? [] : [substr((string) $pair[0], 2).'/'.substr((string) $pair[1], 2), "{$pair[0]}/{$pair[1]}"];
    }

    /**
     * The two full years of a year pair such as 17/18, or null if the
     * word is none.
     *
     * @return ?array{int, int}
     */
    private static function pairOf(string $word): ?array
    {
        if (1 !== preg_match('/^(\d{2}|\d{4})\/(\d{2}|\d{4})$/', $word, $match)) {
            return null;
        }
        $first = self::fullYear($match[1]);
        $second = $first + 1;

        return in_array($match[2], [(string) $second, substr((string) $second, 2)], true) ? [$first, $second] : null;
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
