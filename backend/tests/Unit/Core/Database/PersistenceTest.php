<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Database;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PersistenceTest extends TestCase
{
    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        // Nothing listens on port 1, so connecting is refused at once.
        $persistence = new Persistence(
            ConfigurationFixtures::database('127.0.0.1', 1, 'kcms', 'kcms', 'secret'),
            sys_get_temp_dir(),
            developmentMode: true,
        );

        $statement = $persistence->executeStatement('DELETE FROM core_log');
        self::assertInstanceOf(ExecuteStatementFailure::class, $statement);
        self::assertSame(2002, $statement->errorCode);
        self::assertInstanceOf(FetchAllFailure::class, $persistence->fetchAll('SELECT 1'));
        self::assertFalse($persistence->isReachable());
    }
}
