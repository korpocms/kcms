<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database;

use Kcms\Core\Database\PublicApi\MigrateFailure;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Database\PublicApi\PendingMigrationsFailure;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class MigrationRunnerTest extends DatabaseTestCase
{
    private const string FIXTURE_TABLE = 'kcms_test_migration_fixture';

    /** @var non-empty-string */
    private string $historyTable;

    protected function setUp(): void
    {
        parent::setUp();
        $this->historyTable = 'kcms_test_history_'.bin2hex(random_bytes(4));
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        foreach ([self::FIXTURE_TABLE, $this->historyTable] as $table) {
            $connection->executeStatement('DROP TABLE IF EXISTS '.$connection->quoteSingleIdentifier($table));
        }
        parent::tearDown();
    }

    public function testPendingMigrationsRunOnceInVersionOrderWithTheirOwnHistory(): void
    {
        $runner = new MigrationRunner($this->persistence, new NullLogger());
        $set = new MigrationSet($this->historyTable, __NAMESPACE__.'\Fixtures\Migrations', __DIR__.'/Fixtures/Migrations');
        $versions = [__NAMESPACE__.'\Fixtures\Migrations\Version20260101000000', __NAMESPACE__.'\Fixtures\Migrations\Version20260102000000'];

        self::assertSame($versions, $runner->pending($set));
        self::assertSame($versions, $runner->migrate($set));
        self::assertSame([], $runner->pending($set));
        self::assertSame([], $runner->migrate($set));

        $connection = $this->persistence->connection();
        self::assertEquals(1, $connection->fetchOne('SELECT COUNT(*) FROM '.self::FIXTURE_TABLE));
        self::assertEquals(2, $connection->fetchOne('SELECT COUNT(*) FROM '.$this->historyTable));
    }

    public function testTheCoreMigrationsBringTheDatabaseUpToDate(): void
    {
        $runner = new MigrationRunner($this->persistence, new NullLogger());
        $core = MigrationSet::core(self::checkoutPaths());

        self::assertIsList($runner->migrate($core));

        self::assertSame([], $runner->pending($core));
        self::assertTrue($this->tableExists('core_migrations'));
        self::assertTrue($this->tableExists('core_log'));
    }

    public function testAMissingDirectoryIsAFailure(): void
    {
        $runner = new MigrationRunner($this->persistence, new NullLogger());
        $set = new MigrationSet($this->historyTable, __NAMESPACE__.'\Fixtures\Missing', __DIR__.'/Fixtures/Missing');

        self::assertSame(PendingMigrationsFailure::DirectoryMissing, $runner->pending($set));
        self::assertSame(MigrateFailure::DirectoryMissing, $runner->migrate($set));
    }
}
