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
}
