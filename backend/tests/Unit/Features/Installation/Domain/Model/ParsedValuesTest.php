<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Domain\Model;

use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\ParseDatabaseConnectionFailure;
use Kcms\Features\Installation\Domain\Model\ParseSetupCodeFailure;
use Kcms\Features\Installation\Domain\Model\SetupCode;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class ParsedValuesTest extends TestCase
{
    public function testASetupCodeHasGroupsOfFour(): void
    {
        self::assertInstanceOf(SetupCode::class, SetupCode::parse('ABCD-EFGH-JKMN'));
        self::assertSame(ParseSetupCodeFailure::Malformed, SetupCode::parse('abcd-efgh-jkmn'));
        self::assertSame(ParseSetupCodeFailure::Malformed, SetupCode::parse('ABCD-EFG'));
    }

    public function testAConnectionNeedsItsFieldsAndAValidPort(): void
    {
        self::assertInstanceOf(DatabaseConnection::class, DatabaseConnection::parse('database', 3306, 'kcms', 'kcms', ''));
        self::assertSame(ParseDatabaseConnectionFailure::EmptyHost, DatabaseConnection::parse('', 3306, 'kcms', 'kcms', 'secret'));
        self::assertSame(ParseDatabaseConnectionFailure::EmptyName, DatabaseConnection::parse('database', 3306, '', 'kcms', 'secret'));
        self::assertSame(ParseDatabaseConnectionFailure::EmptyUser, DatabaseConnection::parse('database', 3306, 'kcms', '', 'secret'));
        self::assertSame(ParseDatabaseConnectionFailure::InvalidPort, DatabaseConnection::parse('database', 0, 'kcms', 'kcms', 'secret'));
        self::assertSame(ParseDatabaseConnectionFailure::InvalidPort, DatabaseConnection::parse('database', 65536, 'kcms', 'kcms', 'secret'));
    }
}
