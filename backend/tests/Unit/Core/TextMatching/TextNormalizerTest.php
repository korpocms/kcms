<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\TextMatching;

use Kcms\Core\TextMatching\PublicApi\TextNormalizer;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class TextNormalizerTest extends TestCase
{
    #[DataProvider('texts')]
    public function testNormalizesText(string $text, string $expected): void
    {
        self::assertSame($expected, TextNormalizer::normalize($text));
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function texts(): iterable
    {
        yield 'umlauts and a hyphen' => ['Müller-Lüdenscheidt', 'muller ludenscheidt'];

        yield 'sharp s' => ['Straße', 'strasse'];

        yield 'capital sharp s' => ['STRAẞE', 'strasse'];

        yield 'accents' => ['Café Crème à la Façade', 'cafe creme a la facade'];

        yield 'letters without a base letter' => ['Æsir Œuvre Søren Łódź', 'aesir oeuvre soren lodz'];

        yield 'underscore and dot' => ['Protokoll_2024.pdf', 'protokoll 2024 pdf'];

        yield 'punctuation and spaces collapse' => ['  Hallo,   Welt! (Test) ', 'hallo welt test'];

        yield 'decomposed input' => ["Mu\u{0308}ller", 'muller'];

        yield 'apostrophe' => ["O'Brien", 'o brien'];

        yield 'digits stay' => ['WS 2024/25', 'ws 2024 25'];

        yield 'empty' => ['', ''];

        yield 'only punctuation' => ['-_-', ''];

        yield 'invalid utf-8' => ["ab\xFFcd", 'ab cd'];
    }

    public function testSplitsIntoWords(): void
    {
        self::assertSame(['muller', 'ludenscheidt'], TextNormalizer::words('Müller-Lüdenscheidt'));
        self::assertSame(['hauptstrasse', '5'], TextNormalizer::words(' Hauptstraße 5 '));
        self::assertSame([], TextNormalizer::words(' - '));
    }
}
