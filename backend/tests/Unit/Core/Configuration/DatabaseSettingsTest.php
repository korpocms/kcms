<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Configuration;

use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Configuration\PublicApi\ParseDatabaseSettingsFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class DatabaseSettingsTest extends TestCase
{
    public function testValidSettingsAreAccepted(): void
    {
        $settings = DatabaseSettings::parse('db.example', 3306, 'verein', 'verein', 'secret');

        self::assertInstanceOf(DatabaseSettings::class, $settings);
        self::assertSame('db.example', $settings->host);
        self::assertStringNotContainsString('secret', print_r($settings, true));
    }

    #[DataProvider('invalidSettings')]
    public function testInvalidSettingsAreRejected(string $host, int $port, string $name, string $user, ParseDatabaseSettingsFailure $expected): void
    {
        self::assertSame($expected, DatabaseSettings::parse($host, $port, $name, $user, 'secret'));
    }

    /**
     * @return iterable<string, array{string, int, string, string, ParseDatabaseSettingsFailure}>
     */
    public static function invalidSettings(): iterable
    {
        yield 'empty host' => ['', 3306, 'verein', 'verein', ParseDatabaseSettingsFailure::EmptyHost];

        yield 'empty name' => ['db.example', 3306, '', 'verein', ParseDatabaseSettingsFailure::EmptyName];

        yield 'empty user' => ['db.example', 3306, 'verein', '', ParseDatabaseSettingsFailure::EmptyUser];

        yield 'port zero' => ['db.example', 0, 'verein', 'verein', ParseDatabaseSettingsFailure::InvalidPort];

        yield 'port too high' => ['db.example', 65536, 'verein', 'verein', ParseDatabaseSettingsFailure::InvalidPort];
    }
}
