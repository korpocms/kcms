<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database;

use Kcms\Core\Database\PublicApi\DatabaseSnapshot;
use Kcms\Core\Database\PublicApi\RestoreSnapshotFailure;
use Kcms\Core\Database\PublicApi\TakeSnapshotFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;
use Psr\Log\NullLogger;

/**
 * Snapshots of the update window (ADR 018) against the database, with
 * tables of their own that the test removes again.
 *
 * @internal
 *
 * @coversNothing
 */
final class DatabaseSnapshotTest extends DatabaseTestCase
{
    private const array TABLES = ['snapshot_test_child', 'snapshot_test_parent', 'snapshot_test_added'];

    private TemporaryDirectory $directory;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dropTables();
        $this->directory = new TemporaryDirectory();
        mkdir($this->directory->path);
        $connection = $this->persistence->connection();
        $connection->executeStatement("CREATE TABLE snapshot_test_parent (id INT UNSIGNED NOT NULL PRIMARY KEY, name VARCHAR(50) NOT NULL, data VARBINARY(16) NULL, note TEXT NULL, label VARCHAR(60) AS (CONCAT('#', name)) VIRTUAL, tag VARCHAR(60) AS (UPPER(name)) STORED) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $connection->executeStatement('CREATE TABLE snapshot_test_child (id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, parent_id INT UNSIGNED NOT NULL, CONSTRAINT snapshot_test_child_parent FOREIGN KEY (parent_id) REFERENCES snapshot_test_parent (id) ON DELETE CASCADE) ENGINE=InnoDB');
        $connection->executeStatement("INSERT INTO snapshot_test_parent (id, name, data, note) VALUES (1, 'Ännchen', X'00FF10', NULL), (2, 'Bob', NULL, 'line\nbreak'), (3, '0', X'30', '')");
        for ($i = 0; $i < 450; ++$i) {
            $connection->executeStatement('INSERT INTO snapshot_test_child (parent_id) VALUES (?)', [1 + $i % 3]);
        }
    }

    protected function tearDown(): void
    {
        $this->dropTables();
        $this->directory->remove();
        parent::tearDown();
    }

    public function testARestoreBringsBackRowsWithDefinitionsAndDropsTablesCreatedSince(): void
    {
        $snapshot = new DatabaseSnapshot($this->persistence, new NullLogger());
        $file = $this->directory->path.'/snapshot.php';
        $before = $this->contents();

        self::assertNull($snapshot->take(['snapshot_test_child', 'snapshot_test_parent'], $file));
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM snapshot_test_parent WHERE id = 1');
        $connection->executeStatement('ALTER TABLE snapshot_test_parent ADD COLUMN added INT NULL');
        $connection->executeStatement("UPDATE snapshot_test_parent SET name = 'changed'");
        $connection->executeStatement('CREATE TABLE snapshot_test_added (id INT NOT NULL PRIMARY KEY)');

        $tables = $snapshot->tables();
        self::assertIsList($tables);
        self::assertNull($snapshot->restore($file, array_values(array_filter($tables, static fn (string $table): bool => str_starts_with($table, 'snapshot_test_')))));

        self::assertSame($before, $this->contents());
        self::assertFalse($this->tableExists('snapshot_test_added'));
        self::assertSame(['id', 'name', 'data', 'note', 'label', 'tag'], array_keys($connection->fetchAssociative('SELECT * FROM snapshot_test_parent') ?: []));
        self::assertEquals(451, $connection->fetchOne('SELECT AUTO_INCREMENT FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', ['snapshot_test_child']));
        self::assertSame("<?php exit; ?>\n", fgets(fopen($file, 'r') ?: throw new \RuntimeException()));
    }

    public function testAnIncompleteSnapshotIsRefused(): void
    {
        $snapshot = new DatabaseSnapshot($this->persistence, new NullLogger());
        $file = $this->directory->path.'/snapshot.php';
        self::assertNull($snapshot->take(['snapshot_test_parent'], $file));
        $lines = file($file) ?: [];
        file_put_contents($file, implode('', array_slice($lines, 0, -1)));

        self::assertSame(RestoreSnapshotFailure::Incomplete, $snapshot->restore($file, []));
    }

    #[DataProvider('corruptSnapshots')]
    public function testACorruptSnapshotIsAFailure(string $contents, RestoreSnapshotFailure $expected): void
    {
        $file = $this->directory->path.'/snapshot.php';
        file_put_contents($file, $contents);

        self::assertSame($expected, new DatabaseSnapshot($this->persistence, new NullLogger())->restore($file, []));
        self::assertEquals(1, $this->persistence->connection()->fetchOne('SELECT @@FOREIGN_KEY_CHECKS'), 'Foreign key checks are on again.');
    }

    /**
     * @return iterable<string, array{string, RestoreSnapshotFailure}>
     */
    public static function corruptSnapshots(): iterable
    {
        $guard = "<?php exit; ?>\n";
        $table = '{"table":"snapshot_test_parent","create":"CREATE TABLE snapshot_test_parent (id INT NOT NULL PRIMARY KEY)","columns":["id"]}'."\n";

        yield 'no guard line' => ['{"end":0}'."\n", RestoreSnapshotFailure::NotASnapshot];

        yield 'a line that is no JSON' => [$guard.'{"table":'."\n", RestoreSnapshotFailure::InvalidLine];

        yield 'a line that is no object' => [$guard.'"text"'."\n", RestoreSnapshotFailure::InvalidLine];

        yield 'a table line without its definition' => [$guard.'{"table":"snapshot_test_parent"}'."\n", RestoreSnapshotFailure::InvalidTableLine];

        yield 'an invalid table name' => [$guard.'{"table":"x; DROP","create":"","columns":[]}'."\n", RestoreSnapshotFailure::InvalidTableName];

        yield 'an invalid column name' => [$guard.'{"table":"snapshot_test_parent","create":"","columns":["a b"]}'."\n", RestoreSnapshotFailure::InvalidColumnName];

        yield 'invalid Base64' => [$guard.$table.'{"row":[{"b64":"!!"}]}'."\n", RestoreSnapshotFailure::InvalidValue];

        yield 'a nested value' => [$guard.$table.'{"row":[[1]]}'."\n", RestoreSnapshotFailure::InvalidValue];

        yield 'a refused definition' => [$guard.'{"table":"snapshot_test_parent","create":"CREATE NONSENSE","columns":[]}'."\n", RestoreSnapshotFailure::DatabaseFailed];
    }

    public function testAMissingFileIsAFailure(): void
    {
        $snapshot = new DatabaseSnapshot($this->persistence, new NullLogger());

        self::assertSame(RestoreSnapshotFailure::FileNotOpened, $snapshot->restore($this->directory->path.'/missing.php', []));
        self::assertSame(TakeSnapshotFailure::FileNotOpened, $snapshot->take([], $this->directory->path.'/missing/snapshot.php'));
    }

    public function testAnInvalidTableNameIsAFailure(): void
    {
        $snapshot = new DatabaseSnapshot($this->persistence, new NullLogger());

        self::assertSame(TakeSnapshotFailure::InvalidTableName, $snapshot->take(['x; DROP'], $this->directory->path.'/snapshot.php'));
        self::assertSame(TakeSnapshotFailure::DatabaseFailed, $snapshot->take(['snapshot_test_missing'], $this->directory->path.'/snapshot.php'));
    }

    /**
     * @return array<string, list<array<string, mixed>>>
     */
    private function contents(): array
    {
        $connection = $this->persistence->connection();

        return [
            'parent' => $connection->fetchAllAssociative('SELECT * FROM snapshot_test_parent ORDER BY id'),
            'child' => $connection->fetchAllAssociative('SELECT * FROM snapshot_test_child ORDER BY id'),
        ];
    }

    private function dropTables(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS = 0');
        foreach (self::TABLES as $table) {
            $connection->executeStatement('DROP TABLE IF EXISTS '.$table);
        }
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS = 1');
    }
}
