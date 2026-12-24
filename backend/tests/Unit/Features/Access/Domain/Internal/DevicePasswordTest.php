<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\DevicePassword;
use Kcms\Features\Access\Domain\Internal\ParseDevicePasswordFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class DevicePasswordTest extends TestCase
{
    public function testAPasswordHasSixGroupsOfFourUnambiguousCharacters(): void
    {
        $characters = [];
        for ($i = 0; $i < 200; ++$i) {
            $password = DevicePassword::generate();
            self::assertInstanceOf(DevicePassword::class, $password);
            self::assertMatchesRegularExpression('/^[0-9a-z]{4}(-[0-9a-z]{4}){5}$/D', $password->grouped());
            $characters = [...$characters, ...str_split(str_replace('-', '', $password->grouped()))];
        }
        $used = array_map(strval(...), array_values(array_unique($characters)));
        sort($used, SORT_STRING);

        self::assertSame(str_split('0123456789abcdefghjkmnpqrstvwxyz'), $used, 'All 32 characters occur, and i, l, o, and u never do.');
    }

    public function testEveryPasswordIsParsedBackToItsHash(): void
    {
        for ($i = 0; $i < 200; ++$i) {
            $password = DevicePassword::generate();
            self::assertInstanceOf(DevicePassword::class, $password);
            $parsed = DevicePassword::parse($password->grouped());

            self::assertInstanceOf(DevicePassword::class, $parsed);
            self::assertSame($password->hash(), $parsed->hash());
        }
    }

    #[DataProvider('spellings')]
    public function testDashesWhitespaceAndUpperCaseMakeNoDifference(string $input): void
    {
        $password = DevicePassword::parse($input);

        self::assertInstanceOf(DevicePassword::class, $password);
        self::assertSame(hash('sha256', '0123456789abcdefghjkmnpq'), $password->hash());
        self::assertSame('0123-4567-89ab-cdef-ghjk-mnpq', $password->grouped());
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function spellings(): iterable
    {
        yield 'as shown' => ['0123-4567-89ab-cdef-ghjk-mnpq'];

        yield 'without dashes' => ['0123456789abcdefghjkmnpq'];

        yield 'upper case' => ['0123-4567-89AB-CDEF-GHJK-MNPQ'];

        yield 'with whitespace' => [" 0123 4567\t89ab-cdef ghjk\u{00A0}mnpq\r\n"];
    }

    #[DataProvider('malformed')]
    public function testAnythingElseIsNoDevicePassword(string $input): void
    {
        self::assertSame(ParseDevicePasswordFailure::Malformed, DevicePassword::parse($input));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function malformed(): iterable
    {
        yield 'empty' => [''];

        yield 'too short' => ['0123-4567-89ab-cdef-ghjk-mnp'];

        yield 'too long' => ['0123-4567-89ab-cdef-ghjk-mnpq-r'];

        yield 'a character that is left out' => ['0123-4567-89ab-cdef-ghjk-mnpu'];

        yield 'not UTF-8' => ["0123-4567-89ab-cdef-ghjk-mnp\xFF"];
    }
}
