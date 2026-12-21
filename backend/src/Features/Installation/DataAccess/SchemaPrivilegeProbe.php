<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\DataAccess;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Driver\Exception as DriverException;
use Kcms\Features\Installation\Domain\Model\DatabaseTestFailure;
use Kcms\Features\Installation\Domain\Model\DatabaseTestProblem;

/**
 * Tries the schema changes the migrations make (ADR 007) on two probe
 * tables: create them with a foreign key, alter, write, and drop them. A
 * database user with only data rights connects fine and would fail only
 * at the first migration (ADR 025).
 *
 * MariaDB and MySQL check the rights before they look for the table, so
 * leftovers of an aborted test are dropped only if they exist; otherwise
 * a user without DROP would be told about that instead of the missing
 * CREATE.
 */
final readonly class SchemaPrivilegeProbe
{
    public const string TABLE = 'kcms_setup_probe';

    private const string CHILD_TABLE = self::TABLE.'_child';

    /**
     * The MySQL and MariaDB error codes for missing rights:
     * ER_DBACCESS_DENIED_ERROR, ER_TABLEACCESS_DENIED_ERROR,
     * ER_COLUMNACCESS_DENIED_ERROR, ER_SPECIFIC_ACCESS_DENIED_ERROR, and
     * ER_PROCACCESS_DENIED_ERROR.
     */
    private const array PRIVILEGE_ERRORS = [1044, 1142, 1143, 1227, 1370];

    /**
     * Runs the steps in order and stops at the first failure; null if all
     * of them work. No probe table is left behind.
     */
    public function run(Connection $connection): ?DatabaseTestFailure
    {
        $steps = [
            ['drop tables', function () use ($connection): void {
                foreach ([self::CHILD_TABLE, self::TABLE] as $table) {
                    if ($connection->createSchemaManager()->tablesExist([$table])) {
                        $connection->executeStatement('DROP TABLE '.$table);
                    }
                }
            }],
            ['create tables', static fn () => $connection->executeStatement(
                'CREATE TABLE '.self::TABLE.' (id INT NOT NULL PRIMARY KEY, name VARCHAR(20) NULL, KEY '.self::TABLE.'_name (name)) ENGINE=InnoDB',
            )],
            ['create foreign keys', static fn () => $connection->executeStatement(
                'CREATE TABLE '.self::CHILD_TABLE.' (id INT NOT NULL PRIMARY KEY, parent INT NOT NULL, FOREIGN KEY (parent) REFERENCES '.self::TABLE.' (id)) ENGINE=InnoDB',
            )],
            ['alter tables', static fn () => $connection->executeStatement('ALTER TABLE '.self::TABLE.' ADD COLUMN probe INT NULL')],
            ['write rows', static function () use ($connection): void {
                $connection->insert(self::TABLE, ['id' => 1, 'name' => 'probe']);
                $connection->insert(self::CHILD_TABLE, ['id' => 1, 'parent' => 1]);
                $connection->fetchOne('SELECT name FROM '.self::TABLE.' WHERE id = 1');
                $connection->update(self::TABLE, ['probe' => 1], ['id' => 1]);
                $connection->delete(self::CHILD_TABLE, ['id' => 1]);
                $connection->delete(self::TABLE, ['id' => 1]);
            }],
            ['drop tables', static function () use ($connection): void {
                $connection->executeStatement('DROP TABLE '.self::CHILD_TABLE);
                $connection->executeStatement('DROP TABLE '.self::TABLE);
            }],
        ];

        try {
            foreach ($steps as [$action, $step]) {
                try {
                    $step();
                } catch (\Throwable $error) {
                    return self::isPrivilegeError($error)
                        ? new DatabaseTestFailure(DatabaseTestProblem::PrivilegeMissing, sprintf('The database user may not %s: %s', $action, $error->getMessage()))
                        : new DatabaseTestFailure(DatabaseTestProblem::ConnectionFailed, sprintf('The database cannot %s: %s', $action, $error->getMessage()));
                }
            }

            return null;
        } finally {
            self::dropQuietly($connection);
        }
    }

    /**
     * Whether the error, or one it wraps, is a missing right.
     */
    public static function isPrivilegeError(\Throwable $error): bool
    {
        for ($current = $error; null !== $current; $current = $current->getPrevious()) {
            $code = match (true) {
                $current instanceof DriverException => $current->getCode(),
                $current instanceof \PDOException => $current->errorInfo[1] ?? null,
                default => null,
            };
            if (in_array($code, self::PRIVILEGE_ERRORS, true)) {
                return true;
            }
        }

        return false;
    }

    private static function dropQuietly(Connection $connection): void
    {
        foreach ([self::CHILD_TABLE, self::TABLE] as $table) {
            try {
                $connection->executeStatement('DROP TABLE IF EXISTS '.$table);
            } catch (\Throwable) {
                // The test has failed already, or the table is gone.
            }
        }
    }
}
