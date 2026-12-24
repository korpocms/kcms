<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Performance;

use Doctrine\Migrations\Configuration\Configuration;
use Doctrine\Migrations\Configuration\Connection\ExistingConnection;
use Doctrine\Migrations\Configuration\Migration\ExistingConfiguration;
use Doctrine\Migrations\DependencyFactory;
use Doctrine\Migrations\Metadata\Storage\TableMetadataStorageConfiguration;
use Doctrine\Migrations\MigratorConfiguration;
use Doctrine\Migrations\Version\Direction;
use Doctrine\Migrations\Version\Version;
use Kcms\Core\Database\PublicApi\DatabasePerformanceStore;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Performance\PublicApi\RequestMeasurement;
use Kcms\Tests\Integration\Database\DatabaseTestCase;

/**
 * The hourly aggregates of ADR 045 in the real database: one upsert per
 * request adds to the row of its hour and operation.
 *
 * @internal
 *
 * @coversNothing
 */
final class DatabasePerformanceStoreTest extends DatabaseTestCase
{
    private const string MIGRATION = 'Version20261226000000';

    /** 2100-01-01 10:00:00 UTC, an hour no real request has. */
    private const int HOUR_MS = 4_102_480_800_000;

    private string $operation;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->operation = 'test:'.bin2hex(random_bytes(6));
    }

    protected function tearDown(): void
    {
        $this->persistence->connection()->delete(DatabasePerformanceStore::HOURLY_TABLE, ['operation' => $this->operation]);
        parent::tearDown();
    }

    public function testRequestsOfOneHourAndOperationAddUpInOneRow(): void
    {
        $store = new DatabasePerformanceStore($this->persistence, 90);

        self::assertNull($store->add($this->measurement(offsetMs: 1_000, status: 200, durationMs: 20, databaseMs: 5, queries: 3, memoryKb: 4096)));
        self::assertNull($store->add($this->measurement(offsetMs: 3_599_999, status: 503, durationMs: 1500, databaseMs: 700, queries: 9, memoryKb: 2048)));
        self::assertNull($store->add($this->measurement(offsetMs: 3_600_000, status: 404, durationMs: 40, databaseMs: 1, queries: 1, memoryKb: 1024)));

        $rows = $this->persistence->connection()->fetchAllAssociative(
            'SELECT * FROM performance_hourly WHERE operation = ? ORDER BY hour',
            [$this->operation],
        );
        self::assertCount(2, $rows, 'The request of the next hour starts a new row.');
        self::assertEquals([
            'hour' => '2100-01-01 10:00:00',
            'requests' => 2,
            'status_2xx' => 1,
            'status_3xx' => 0,
            'status_4xx' => 0,
            'status_5xx' => 1,
            'duration_sum' => 1520,
            'duration_max' => 1500,
            'bucket_25' => 1,
            'bucket_50' => 0,
            'bucket_100' => 0,
            'bucket_200' => 0,
            'bucket_300' => 0,
            'bucket_500' => 0,
            'bucket_1000' => 0,
            'bucket_2000' => 1,
            'bucket_5000' => 0,
            'bucket_over' => 0,
            'database_sum' => 705,
            'queries_sum' => 12,
            'memory_max' => 4096,
            'expires_at' => '2100-04-01 10:00:00',
        ], array_diff_key($rows[0], ['operation' => true]));
        self::assertEquals(
            ['2100-01-01 11:00:00', 1, 1, 0, 1, 40, 1024],
            [$rows[1]['hour'], $rows[1]['requests'], $rows[1]['status_4xx'], $rows[1]['bucket_25'], $rows[1]['bucket_50'], $rows[1]['duration_max'], $rows[1]['memory_max']],
        );
    }

    public function testAnOpenTransactionDoesNotTakeTheFiguresWithIt(): void
    {
        $connection = $this->persistence->connection();
        $connection->beginTransaction();

        self::assertNull(new DatabasePerformanceStore($this->persistence, 90)->add($this->measurement(offsetMs: 0, status: 200, durationMs: 10, databaseMs: 0, queries: 0, memoryKb: 1)));

        self::assertFalse($connection->isTransactionActive(), 'The abandoned transaction is rolled back, not committed.');
        self::assertEquals(1, $connection->fetchOne('SELECT requests FROM performance_hourly WHERE operation = ?', [$this->operation]));
    }

    public function testTheMigrationRollsBackAndAppliesAgain(): void
    {
        $tables = [DatabasePerformanceStore::HOURLY_TABLE, DatabasePerformanceStore::PEAK_TABLE, DatabasePerformanceStore::CHECK_TABLE];
        self::assertTrue($this->tablesExist($tables));

        // An interrupted run leaves the version unapplied, so the next
        // migrateCore() applies it again.
        $this->migrateThisVersion(Direction::DOWN);
        self::assertFalse($this->tableExists(DatabasePerformanceStore::HOURLY_TABLE));
        self::assertFalse($this->tableExists(DatabasePerformanceStore::PEAK_TABLE));
        self::assertFalse($this->tableExists(DatabasePerformanceStore::CHECK_TABLE));

        $this->migrateCore();
        self::assertTrue($this->tablesExist($tables));
    }

    /**
     * @param list<string> $tables
     */
    private function tablesExist(array $tables): bool
    {
        return $this->persistence->connection()->createSchemaManager()->tablesExist($tables);
    }

    private function migrateThisVersion(string $direction): void
    {
        $core = MigrationSet::core(self::checkoutPaths());
        $storage = new TableMetadataStorageConfiguration();
        $storage->setTableName($core->historyTable);
        $configuration = new Configuration();
        $configuration->addMigrationsDirectory($core->namespace, $core->directory);
        $configuration->setMetadataStorageConfiguration($storage);
        $configuration->setTransactional(false);
        $dependencies = DependencyFactory::fromConnection(new ExistingConfiguration($configuration), new ExistingConnection($this->persistence->connection()));
        $dependencies->getMetadataStorage()->ensureInitialized();
        $plan = $dependencies->getMigrationPlanCalculator()->getPlanForVersions([new Version($core->namespace.'\\'.self::MIGRATION)], $direction);
        $dependencies->getMigrator()->migrate($plan, new MigratorConfiguration());
    }

    private function measurement(int $offsetMs, int $status, int $durationMs, int $databaseMs, int $queries, int $memoryKb): RequestMeasurement
    {
        return new RequestMeasurement($this->operation, $status, self::HOUR_MS + $offsetMs, $durationMs, $databaseMs, $queries, $memoryKb);
    }
}
