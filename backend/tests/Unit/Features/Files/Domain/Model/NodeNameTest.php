<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Files\Domain\Model;

use Kcms\Features\Files\Domain\Model\NodeName;
use Kcms\Features\Files\Domain\Model\ParseNodeNameFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Names of directories and files work on Windows, macOS, and Linux, are
 * stored in NFC, and are unique per directory without regard to letter
 * case, while accents distinguish them (ADR 040).
 *
 * @internal
 *
 * @coversNothing
 */
final class NodeNameTest extends TestCase
{
    #[DataProvider('refusedNames')]
    public function testNamesThatDoNotWorkEverywhereAreRefused(string $raw, ParseNodeNameFailure $expected): void
    {
        self::assertSame($expected, NodeName::parse($raw));
    }

    /**
     * @return iterable<string, array{string, ParseNodeNameFailure}>
     */
    public static function refusedNames(): iterable
    {
        yield 'empty' => ['', ParseNodeNameFailure::Empty];

        yield 'not UTF-8' => ["Prot\xC3\x28koll", ParseNodeNameFailure::NotUtf8];
        foreach (['\\', '/', ':', '*', '?', '"', '<', '>', '|'] as $character) {
            yield 'with '.$character => ['Haus'.$character.'halt.xlsx', ParseNodeNameFailure::ForbiddenCharacter];
        }

        yield 'a tab' => ["Haus\thalt", ParseNodeNameFailure::ControlCharacter];

        yield 'a line break' => ["Haus\nhalt", ParseNodeNameFailure::ControlCharacter];

        yield 'DEL' => ["Haus\x7Fhalt", ParseNodeNameFailure::ControlCharacter];

        yield 'a C1 control' => ["Haus\u{0085}halt", ParseNodeNameFailure::ControlCharacter];

        yield 'a leading space' => [' Haushalt', ParseNodeNameFailure::SurroundingSpace];

        yield 'a trailing space' => ['Haushalt ', ParseNodeNameFailure::SurroundingSpace];

        yield 'a trailing dot' => ['Haushalt.', ParseNodeNameFailure::TrailingDot];

        yield 'a dot' => ['.', ParseNodeNameFailure::TrailingDot];

        yield 'two dots' => ['..', ParseNodeNameFailure::TrailingDot];

        yield '256 bytes' => [str_repeat('a', 256), ParseNodeNameFailure::TooLong];

        yield '128 two-byte characters' => [str_repeat('ä', 128), ParseNodeNameFailure::TooLong];
        foreach (['CON', 'prn', 'Aux', 'NUL', 'COM1', 'com9', 'LPT1', 'LPT9', 'CON.txt', 'nul.tar.gz'] as $reserved) {
            yield 'reserved '.$reserved => [$reserved, ParseNodeNameFailure::Reserved];
        }
    }

    #[DataProvider('acceptedNames')]
    public function testOrdinaryNamesAreAccepted(string $raw): void
    {
        $name = NodeName::parse($raw);

        self::assertInstanceOf(NodeName::class, $name);
        self::assertSame($raw, $name->value());
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function acceptedNames(): iterable
    {
        yield 'with extension' => ['Haushalt 2026.xlsx'];

        yield 'with umlauts' => ['Bierwart – Preisliste für Füxe.pdf'];

        yield 'a dot file' => ['.htaccess'];

        yield 'inner spaces and dots' => ['WS 2026. Protokoll . final'];

        yield '255 bytes' => [str_repeat('a', 255)];

        yield 'reserved names inside others' => ['CONSOLE.txt'];

        yield 'COM0 is no device' => ['COM0'];

        yield 'LPT10 is no device' => ['LPT10'];

        yield 'an emoji' => ['Kneipe 🍺.jpg'];
    }

    public function testNamesAreStoredInNfc(): void
    {
        $decomposed = NodeName::parse("Ba\u{0308}r.txt");

        self::assertInstanceOf(NodeName::class, $decomposed);
        self::assertSame("B\u{00E4}r.txt", $decomposed->value());
    }

    public function testKeysIgnoreLetterCaseButNotAccents(): void
    {
        self::assertSame(self::key('Haushalt.xlsx'), self::key('HAUSHALT.XLSX'));
        self::assertSame(self::key('Bär'), self::key('BÄR'));
        self::assertSame(self::key("Ba\u{0308}r"), self::key('Bär'), 'Decomposed and composed forms are the same name.');
        self::assertNotSame(self::key('Bär'), self::key('Bar'));
        self::assertSame('haushalt.xlsx', self::key('Haushalt.XLSX'));
    }

    public function testNumberedNamesKeepTheirExtension(): void
    {
        self::assertSame('Haushalt (2).xlsx', self::parsed('Haushalt.xlsx')->numbered(2)->value());
        self::assertSame('Archiv.tar (3).gz', self::parsed('Archiv.tar.gz')->numbered(3)->value());
        self::assertSame('Protokolle (2)', self::parsed('Protokolle')->numbered(2)->value());
        self::assertSame('.htaccess (2)', self::parsed('.htaccess')->numbered(2)->value());
    }

    public function testNumberedNamesStayWithinTheLimit(): void
    {
        $numbered = self::parsed(str_repeat('ä', 125).'.pdf')->numbered(12);

        self::assertLessThanOrEqual(NodeName::MAX_BYTES, strlen($numbered->value()));
        self::assertStringEndsWith(' (12).pdf', $numbered->value());
        self::assertTrue(mb_check_encoding($numbered->value(), 'UTF-8'), 'No character is cut in half.');
    }

    private static function parsed(string $raw): NodeName
    {
        $name = NodeName::parse($raw);
        self::assertInstanceOf(NodeName::class, $name);

        return $name;
    }

    private static function key(string $raw): string
    {
        return self::parsed($raw)->key();
    }
}
