<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\Internal;

/**
 * The normalization behind TextNormalizer, shared with FoldedText so both
 * fold text the same way.
 */
final class Folding
{
    /** Letters that keep no base letter when their marks are removed. */
    private const array LETTERS = [
        'ß' => 'ss',
        'æ' => 'ae',
        'œ' => 'oe',
        'ø' => 'o',
        'ł' => 'l',
        'đ' => 'd',
        'ð' => 'd',
        'þ' => 'th',
        'ı' => 'i',
    ];

    /** The most clusters remembered; beyond, the memory starts over. */
    private const int MAX_CLUSTERS = 10_000;

    /**
     * The folded characters and UTF-16 length of each cluster seen: the
     * guess pass folds thousands of names a cluster at a time, and
     * normalizing a cluster costs far more than looking it up (ADR 045
     * benchmark).
     *
     * @var array<string, array{list<string>, int}>
     */
    private static array $clusters = [];

    private function __construct() {}

    public static function normalize(string $text): string
    {
        $lower = mb_strtolower(mb_scrub($text, 'UTF-8'), 'UTF-8');
        $decomposed = \Normalizer::normalize($lower, \Normalizer::FORM_D);
        if (!is_string($decomposed)) {
            $decomposed = $lower;
        }
        $withoutMarks = preg_replace('/\p{M}+/u', '', $decomposed) ?? '';
        $folded = strtr($withoutMarks, self::LETTERS);

        return trim(preg_replace('/[^\p{L}\p{N}]+/u', ' ', $folded) ?? '');
    }

    /**
     * The characters one grapheme cluster folds to, none if it folds
     * away, and its length in UTF-16 code units, as JavaScript counts.
     *
     * @return array{list<string>, int}
     */
    public static function cluster(string $cluster): array
    {
        if (isset(self::$clusters[$cluster])) {
            return self::$clusters[$cluster];
        }
        if (count(self::$clusters) >= self::MAX_CLUSTERS) {
            self::$clusters = [];
        }
        $folded = self::normalize($cluster);

        return self::$clusters[$cluster] = [
            '' === $folded ? [] : mb_str_split($folded, 1, 'UTF-8'),
            intdiv(strlen(mb_convert_encoding($cluster, 'UTF-16LE', 'UTF-8')), 2),
        ];
    }
}
