<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\PublicApi;

/**
 * Kölner Phonetik (Hans Joachim Postel, 1969): a code for how a German
 * word sounds, so Meier, Maier, Mayer, and Meyer share one (ADR 044).
 */
final class KoelnerPhonetik
{
    /** The most codes remembered; beyond, the memory starts over. */
    private const int MAX_REMEMBERED = 10_000;

    /**
     * The code of each text seen: the guess pass codes the same names
     * many times (ADR 045 benchmark).
     *
     * @var array<string, string>
     */
    private static array $codes = [];

    private function __construct() {}

    /**
     * The code of the text. The text is normalized first, so umlauts count
     * as their base vowels and `ß` as `ss`; everything but the letters `a`
     * to `z` is skipped, and the remaining letters are coded as one
     * sequence ("Müller-Lüdenscheidt" gives 65752682). Compare names word
     * by word to match each word separately. Empty when the text has no
     * such letters.
     */
    public static function code(string $text): string
    {
        if (!isset(self::$codes[$text]) && count(self::$codes) >= self::MAX_REMEMBERED) {
            self::$codes = [];
        }

        return self::$codes[$text] ??= self::computed($text);
    }

    private static function computed(string $text): string
    {
        $plain = preg_replace('/[^a-z]/', '', TextNormalizer::normalize($text)) ?? '';
        if ('' === $plain) {
            return '';
        }
        $letters = str_split($plain);

        $digits = '';
        foreach ($letters as $index => $letter) {
            $digits .= self::digitsOf($letter, $letters[$index - 1] ?? '', $letters[$index + 1] ?? '', 0 === $index);
        }

        $collapsed = '';
        foreach (str_split($digits) as $digit) {
            if (!str_ends_with($collapsed, $digit)) {
                $collapsed .= $digit;
            }
        }
        if ('' === $collapsed) {
            return '';
        }

        return $collapsed[0].str_replace('0', '', substr($collapsed, 1));
    }

    private static function digitsOf(string $letter, string $previous, string $next, bool $isFirst): string
    {
        return match ($letter) {
            'a', 'e', 'i', 'j', 'o', 'u', 'y' => '0',
            'h' => '',
            'b' => '1',
            'p' => 'h' === $next ? '3' : '1',
            'd', 't' => self::isOneOf($next, 'csz') ? '8' : '2',
            'f', 'v', 'w' => '3',
            'g', 'k', 'q' => '4',
            'c' => self::codeOfC($previous, $next, $isFirst),
            'x' => self::isOneOf($previous, 'ckq') ? '8' : '48',
            'l' => '5',
            'm', 'n' => '6',
            'r' => '7',
            's', 'z' => '8',
            default => '',
        };
    }

    private static function codeOfC(string $previous, string $next, bool $isFirst): string
    {
        if ($isFirst) {
            return self::isOneOf($next, 'ahkloqrux') ? '4' : '8';
        }
        if (self::isOneOf($previous, 'sz')) {
            return '8';
        }

        return self::isOneOf($next, 'ahkoqux') ? '4' : '8';
    }

    private static function isOneOf(string $letter, string $letters): bool
    {
        return '' !== $letter && str_contains($letters, $letter);
    }
}
