<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\PublicApi;

use Kcms\Core\TextMatching\Internal\Folding;

/**
 * Turns text into the form that search compares (ADR 044): lowercase,
 * accents and umlauts folded to their base letters, `ß` as `ss`, and
 * every character that is neither a letter nor a digit (hyphen,
 * underscore, dot, other punctuation, whitespace) as one space between
 * words. Academic titles are not handled.
 *
 * Works without the intl extension: `\Normalizer` comes from the Symfony
 * polyfill when intl is missing.
 */
final class TextNormalizer
{
    private function __construct() {}

    /**
     * The normalized text: words separated by single spaces, no space at
     * either end. Invalid UTF-8 sequences are replaced first.
     */
    public static function normalize(string $text): string
    {
        return Folding::normalize($text);
    }

    /**
     * The words of the normalized text.
     *
     * @return list<string>
     */
    public static function words(string $text): array
    {
        $normalized = self::normalize($text);

        return '' === $normalized ? [] : explode(' ', $normalized);
    }
}
