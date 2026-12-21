<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\PasswordPolicy;
use Kcms\Features\Access\Domain\Model\AccountProblem;
use Kcms\Features\Access\Domain\Model\AccountRejected;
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
        new PasswordPolicy()->check($password);

        $this->expectNotToPerformAssertions();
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
        self::assertSame(AccountProblem::PasswordTooShort, self::problemOf('abcdefghijk'));
    }

    public function testLongerPasswordsAreRejected(): void
    {
        self::assertSame(AccountProblem::PasswordTooLong, self::problemOf(str_repeat('a', 129)));
    }

    private static function problemOf(string $password): ?AccountProblem
    {
        try {
            new PasswordPolicy()->check($password);

            return null;
        } catch (AccountRejected $rejected) {
            return $rejected->problem;
        }
    }
}
