<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database;

use Kcms\Core\Database\PublicApi\DatabaseSnapshot;
use Kcms\Tests\Unit\Core\TemporaryDirectory;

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
        $connection->executeStatement('CREATE TABLE snapshot_test_parent (id INT UNSIGNED NOT NULL PRIMARY KEY, name VARCHAR(50) NOT NULL, data VARBINARY(16) NULL, note TEXT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        $connection->executeStatement('CREATE TABLE snapshot_test_child (id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, parent_id INT UNSIGNED NOT NULL, CONSTRAINT snapshot_test_child_parent FOREIGN KEY (parent_id) REFERENCES snapshot_test_parent (id) ON DELETE CASCADE) ENGINE=InnoDB');
        $connection->executeStatement("INSERT INTO snapshot_test_parent VALUES (1, 'Ännchen', X'00FF10', NULL), (2, 'Bob', NULL, 'line\nbreak'), (3, '0', X'30', '')");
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
        $snapshot = new DatabaseSnapshot($this->persistence);
        $file = $this->directory->path.'/snapshot.php';
        $before = $this->contents();

        $snapshot->take(['snapshot_test_child', 'snapshot_test_parent'], $file);
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM snapshot_test_parent WHERE id = 1');
        $connection->executeStatement('ALTER TABLE snapshot_test_parent ADD COLUMN added INT NULL');
        $connection->executeStatement("UPDATE snapshot_test_parent SET name = 'changed'");
        $connection->executeStatement('CREATE TABLE snapshot_test_added (id INT NOT NULL PRIMARY KEY)');

        $snapshot->restore($file, array_values(array_filter($snapshot->tables(), static fn (string $table): bool => str_starts_with($table, 'snapshot_test_'))));

        self::assertSame($before, $this->contents());
        self::assertFalse($this->tableExists('snapshot_test_added'));
        self::assertSame(['id', 'name', 'data', 'note'], array_keys($connection->fetchAssociative('SELECT * FROM snapshot_test_parent') ?: []));
        self::assertEquals(451, $connection->fetchOne('SELECT AUTO_INCREMENT FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', ['snapshot_test_child']));
        self::assertSame("<?php exit; ?>\n", fgets(fopen($file, 'r') ?: throw new \RuntimeException()));
    }

    public function testAnIncompleteSnapshotIsRefused(): void
    {
        $snapshot = new DatabaseSnapshot($this->persistence);
        $file = $this->directory->path.'/snapshot.php';
        $snapshot->take(['snapshot_test_parent'], $file);
        $lines = file($file) ?: [];
        file_put_contents($file, implode('', array_slice($lines, 0, -1)));

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('incomplete');

        $snapshot->restore($file, []);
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
