<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\CheckPasswordFailure;
use Kcms\Features\Access\Domain\Internal\PasswordPolicy;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PasswordPolicyTest extends TestCase
{
    #[DataProvider('acceptedPasswords')]
    public function testPasswordsOfTwelveToOneHundredTwentyEightCharactersAreAccepted(string $password): void
    {
        self::assertNull(new PasswordPolicy()->check($password));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function acceptedPasswords(): iterable
    {
        yield '12 characters' => ['abcdefghijkl'];

        yield '12 characters with umlauts, more bytes' => ['äöüäöüäöüäöü'];

        yield 'a passphrase with spaces' => ['correct horse battery staple'];

        yield '128 characters' => [str_repeat('ß', 128)];
    }

    public function testShorterPasswordsAreRejected(): void
    {
        self::assertSame(CheckPasswordFailure::TooShort, new PasswordPolicy()->check('abcdefghijk'));
    }

    public function testLongerPasswordsAreRejected(): void
    {
        self::assertSame(CheckPasswordFailure::TooLong, new PasswordPolicy()->check(str_repeat('a', 129)));
    }
}
