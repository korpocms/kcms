<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\PublicApi;

/**
 * Levenshtein distance by character, for the guess pass of search
 * (ADR 044). PHP's `levenshtein()` counts bytes, so an umlaut would count
 * as two; this counts each Unicode code point as one.
 */
final class EditDistance
{
    private function __construct() {}

    /**
     * The number of inserted, deleted, or replaced characters that turn
     * one text into the other. Compare normalized words.
     */
    public static function between(string $a, string $b): int
    {
        if ($a === $b) {
            return 0;
        }
        if (self::isAscii($a) && self::isAscii($b)) {
            // One byte per character: PHP's levenshtein() counts the same, many times faster.
            return levenshtein($a, $b);
        }
        $from = mb_str_split($a, 1, 'UTF-8');
        $to = mb_str_split($b, 1, 'UTF-8');
        if ([] === $from) {
            return count($to);
        }
        if ([] === $to) {
            return count($from);
        }

        $previous = range(0, count($to));
        foreach ($from as $i => $fromCharacter) {
            $current = [$i + 1];
            foreach ($to as $j => $toCharacter) {
                $current[] = min(
                    $previous[$j + 1] + 1,
                    $current[$j] + 1,
                    $previous[$j] + ($fromCharacter === $toCharacter ? 0 : 1),
                );
            }
            $previous = $current;
        }

        return $previous[count($to)];
    }

    /**
     * The largest distance at which a guess still counts for this
     * normalized word: none up to 4 letters, 1 up to 8, 2 beyond.
     */
    public static function allowed(string $word): int
    {
        $length = mb_strlen($word, 'UTF-8');

        return match (true) {
            $length <= 4 => 0,
            $length <= 8 => 1,
            default => 2,
        };
    }

    private static function isAscii(string $text): bool
    {
        return !preg_match('/[\x80-\xFF]/', $text);
    }
}
