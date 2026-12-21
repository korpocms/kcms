<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\DataAccess;

use Doctrine\DBAL\Driver\PDO\Exception as PdoDriverException;
use Doctrine\DBAL\Exception\DriverException;
use Kcms\Features\Installation\DataAccess\SchemaPrivilegeProbe;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SchemaPrivilegeProbeTest extends TestCase
{
    #[DataProvider('privilegeCodes')]
    public function testMissingRightsAreRecognized(int $code): void
    {
        $pdo = self::pdoException($code);

        self::assertTrue(SchemaPrivilegeProbe::isPrivilegeError($pdo));
        self::assertTrue(SchemaPrivilegeProbe::isPrivilegeError(new DriverException(PdoDriverException::new($pdo), null)));
        self::assertTrue(SchemaPrivilegeProbe::isPrivilegeError(new \RuntimeException('Wrapped', 0, $pdo)), 'Wrapped errors are recognized.');
    }

    /**
     * @return iterable<string, array{int}>
     */
    public static function privilegeCodes(): iterable
    {
        yield 'database access denied' => [1044];

        yield 'table access denied' => [1142];

        yield 'column access denied' => [1143];

        yield 'specific access denied' => [1227];

        yield 'routine access denied' => [1370];
    }

    public function testOtherErrorsAreNotMissingRights(): void
    {
        $missingTable = self::pdoException(1146);

        self::assertFalse(SchemaPrivilegeProbe::isPrivilegeError($missingTable));
        self::assertFalse(SchemaPrivilegeProbe::isPrivilegeError(new DriverException(PdoDriverException::new($missingTable), null)));
        self::assertFalse(SchemaPrivilegeProbe::isPrivilegeError(new \RuntimeException('Something else', 1142)), 'Only database errors carry these codes.');
    }

    private static function pdoException(int $code): \PDOException
    {
        $exception = new \PDOException(sprintf('SQLSTATE[42000]: error %d', $code));
        $exception->errorInfo = ['42000', $code, 'denied'];

        return $exception;
    }
}
