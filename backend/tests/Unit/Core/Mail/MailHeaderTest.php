<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Mail;

use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\MailHeader;
use Kcms\Core\Mail\PublicApi\MailHeaderProblem;
use Kcms\Core\Mail\PublicApi\MailHeaderRefused;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\ParseMailHeaderFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class MailHeaderTest extends TestCase
{
    public function testABimiSelectorIsAccepted(): void
    {
        $header = MailHeader::parse('BIMI-Selector', 'v=BIMI1; s=kcms');

        self::assertInstanceOf(MailHeader::class, $header);
        self::assertSame(['BIMI-Selector', 'v=BIMI1; s=kcms'], [$header->name, $header->value]);
    }

    #[DataProvider('refusedHeaders')]
    public function testRefusedHeadersNameTheirProblem(string $name, string $value, ParseMailHeaderFailure $problem): void
    {
        self::assertSame($problem, MailHeader::parse($name, $value));
    }

    /**
     * @return iterable<string, array{string, string, ParseMailHeaderFailure}>
     */
    public static function refusedHeaders(): iterable
    {
        yield 'empty name' => ['', 'x', ParseMailHeaderFailure::NameInvalid];

        yield 'name with a colon' => ['X-Test:', 'x', ParseMailHeaderFailure::NameInvalid];

        yield 'name with a space' => ['X Test', 'x', ParseMailHeaderFailure::NameInvalid];

        yield 'name with a line break' => ["X-Test\r\nBcc", 'x', ParseMailHeaderFailure::NameInvalid];

        yield 'name longer than 64' => [str_repeat('X', 65), 'x', ParseMailHeaderFailure::NameInvalid];

        yield 'reserved From' => ['From', 'x', ParseMailHeaderFailure::NameReserved];

        yield 'reserved in lower case' => ['bcc', 'x', ParseMailHeaderFailure::NameReserved];

        yield 'reserved in mixed case' => ['dKiM-sIgNaTuRe', 'x', ParseMailHeaderFailure::NameReserved];

        yield 'reserved Authentication-Results' => ['Authentication-Results', 'x', ParseMailHeaderFailure::NameReserved];

        yield 'empty value' => ['X-Test', '', ParseMailHeaderFailure::ValueInvalid];

        yield 'blank value' => ['X-Test', '   ', ParseMailHeaderFailure::ValueInvalid];

        yield 'CR LF injection' => ['X-Test', "a\r\nBcc: victim@example.org", ParseMailHeaderFailure::ValueInvalid];

        yield 'bare LF' => ['X-Test', "a\nb", ParseMailHeaderFailure::ValueInvalid];

        yield 'bare CR' => ['X-Test', "a\rb", ParseMailHeaderFailure::ValueInvalid];

        yield 'NUL byte' => ['X-Test', "a\0b", ParseMailHeaderFailure::ValueInvalid];

        yield 'DEL' => ['X-Test', "a\x7Fb", ParseMailHeaderFailure::ValueInvalid];

        yield 'value longer than 998 bytes' => ['X-Test', str_repeat('a', 999), ParseMailHeaderFailure::ValueInvalid];

        yield 'invalid UTF-8' => ['X-Test', "a\xC3", ParseMailHeaderFailure::ValueInvalid];
    }

    public function testAValueOf998BytesIsAccepted(): void
    {
        $header = MailHeader::parse('X-Test', str_repeat('a', 998));

        self::assertInstanceOf(MailHeader::class, $header);
        self::assertSame(998, strlen($header->value));
    }

    public function testAListNamesTheIndexOfTheRefusedHeader(): void
    {
        self::assertEquals(
            new MailHeaderRefused(1, MailHeaderProblem::NameReserved),
            self::settings([['name' => 'X-One', 'value' => '1'], ['name' => 'Subject', 'value' => 'x']]),
        );
    }

    public function testNamesMayNotRepeatInAnyCase(): void
    {
        self::assertEquals(
            new MailHeaderRefused(2, MailHeaderProblem::Duplicate),
            self::settings([['name' => 'X-One', 'value' => '1'], ['name' => 'X-Two', 'value' => '2'], ['name' => 'x-one', 'value' => '3']]),
        );
    }

    public function testAtMostTwentyHeadersAreAllowed(): void
    {
        $pairs = array_map(static fn (int $number): array => ['name' => 'X-Header-'.$number, 'value' => 'v'], range(1, 20));
        $settings = self::settings($pairs);
        self::assertInstanceOf(MailSettings::class, $settings);
        self::assertCount(20, $settings->headers);

        self::assertEquals(
            new MailHeaderRefused(20, MailHeaderProblem::TooMany),
            self::settings([...$pairs, ['name' => 'X-Header-21', 'value' => 'v']]),
        );
    }

    /**
     * @param list<array{name: string, value: string}> $headers
     */
    private static function settings(array $headers): mixed
    {
        return MailSettings::parse('smtp.verein.example', 587, MailEncryption::StartTls, '', '', 'kcms@verein.example', $headers);
    }
}
