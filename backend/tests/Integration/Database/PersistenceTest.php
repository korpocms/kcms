<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;

/**
 * @internal
 *
 * @coversNothing
 */
final class PersistenceTest extends DatabaseTestCase
{
    public function testStatementsRunWithTheirParameters(): void
    {
        self::assertSame([['answer' => 'forty-two']], $this->persistence->fetchAll('SELECT ? AS answer', ['forty-two']));
        self::assertSame(0, $this->persistence->executeStatement('SET @persistence_test = ?', ['set']));
        self::assertTrue($this->persistence->isReachable());
    }

    public function testARefusedStatementIsAFailureWithItsSqlState(): void
    {
        $query = $this->persistence->fetchAll('SELECT * FROM persistence_test_missing');
        self::assertInstanceOf(FetchAllFailure::class, $query);
        self::assertSame('42S02', $query->sqlState);
        self::assertSame(1146, $query->errorCode);

        $statement = $this->persistence->executeStatement('DELETE FROM persistence_test_missing');
        self::assertInstanceOf(ExecuteStatementFailure::class, $statement);
        self::assertSame('42S02', $statement->sqlState);
    }
}
