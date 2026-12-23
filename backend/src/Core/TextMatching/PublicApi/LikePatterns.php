<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\PublicApi;

/**
 * `LIKE` patterns for the SQL pass of search (ADR 044).
 *
 * Callers apply the patterns to the raw columns as bound parameters, with
 * the default escape character of MariaDB and MySQL (`\`). The columns
 * use `utf8mb4_unicode_ci`, which already ignores case and accents, so a
 * query word can be passed as typed. `LIKE` compares letter by letter and
 * does not equate `ß` with `ss`: a word containing one of them also yields
 * the patterns of the other spelling (all `ß` as `ss`, all `ss` as `ß`;
 * mixed spellings such as "Schloßstrasse" are not generated).
 *
 * In stored text, a space, a hyphen, or an underscore starts a word,
 * matching what `TextNormalizer` treats as word boundaries.
 */
final class LikePatterns
{
    private function __construct() {}

    /**
     * The text with `\`, `%`, and `_` escaped, so `LIKE` matches it
     * literally.
     */
    public static function escape(string $text): string
    {
        return addcslashes($text, '\%_');
    }

    /**
     * The word as typed, plus its other `ß`/`ss` spellings.
     *
     * @return list<string>
     */
    public static function spellings(string $word): array
    {
        $spellings = [$word];
        if (str_contains($word, 'ß') || str_contains($word, 'ẞ')) {
            $spellings[] = str_replace(['ß', 'ẞ'], 'ss', $word);
        }
        if (1 === preg_match('/ss/iu', $word)) {
            $spellings[] = preg_replace('/ss/iu', 'ß', $word) ?? $word;
        }

        return array_values(array_unique($spellings));
    }

    /**
     * Patterns that match when the word starts the text or a word inside
     * it. A column matches the word if it matches any of them.
     *
     * @return list<string>
     */
    public static function wordStart(string $word): array
    {
        $patterns = [];
        foreach (self::spellings($word) as $spelling) {
            $escaped = self::escape($spelling);
            $patterns[] = $escaped.'%';
            $patterns[] = '% '.$escaped.'%';
            $patterns[] = '%-'.$escaped.'%';
            $patterns[] = '%\_'.$escaped.'%';
        }

        return $patterns;
    }

    /**
     * Patterns that match when the word occurs anywhere in the text, one
     * per spelling.
     *
     * @return list<string>
     */
    public static function contains(string $word): array
    {
        return array_map(
            static fn (string $spelling): string => '%'.self::escape($spelling).'%',
            self::spellings($word),
        );
    }

    /**
     * The pattern that matches when the text ends with the suffix, such as
     * a file extension.
     */
    public static function endsWith(string $suffix): string
    {
        return '%'.self::escape($suffix);
    }
}
