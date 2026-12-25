<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Database\Internal\SnapshotValue;
use Psr\Log\LoggerInterface;

/**
 * Takes and restores snapshots of database tables for the update window
 * (ADR 018): the definition and every row of each table, written to one
 * file in the data directory's tmp/.
 *
 * The file starts with a PHP line that ends the script, so a request for
 * it, should the deny rule of kcms/ ever fail, outputs nothing (ADR 019).
 * Every other line is one JSON document: a table with its CREATE TABLE
 * statement and the columns it stores, which leave out generated columns,
 * or one row of the table before it. Strings that are not UTF-8 are
 * stored as Base64.
 *
 * MariaDB and MySQL commit schema changes immediately, so a restore drops
 * the tables in scope, which includes tables a failed migration created,
 * and creates the snapshot's tables again with their rows. Foreign key
 * checks are off meanwhile, because tables are restored one by one.
 *
 * Errors of the database are logged with their details where they
 * happen; the failures only say that the database failed.
 */
final readonly class DatabaseSnapshot
{
    private const string GUARD = "<?php exit; ?>\n";

    private const int ROWS_PER_INSERT = 200;

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    /**
     * The base tables of the database, sorted by name.
     *
     * @return list<string>|TablesFailure
     */
    #[\NoDiscard]
    public function tables(): array|TablesFailure
    {
        try {
            $rows = $this->persistence->connection()->fetchAllNumeric('SHOW FULL TABLES');
        } catch (DbalException $e) {
            $this->logger->error('Listing the tables failed', ['exception' => $e]);

            return TablesFailure::DatabaseFailed;
        }
        $tables = [];
        foreach ($rows as $row) {
            if ('BASE TABLE' === ($row[1] ?? null) && is_string($row[0])) {
                $tables[] = $row[0];
            }
        }
        sort($tables, SORT_STRING);

        return $tables;
    }

    /**
     * Writes the tables with their rows to the file.
     *
     * @param list<string> $tables
     */
    #[\NoDiscard]
    public function take(array $tables, string $file): ?TakeSnapshotFailure
    {
        $handle = @fopen($file, 'wb');
        if (false === $handle) {
            return TakeSnapshotFailure::FileNotOpened;
        }

        try {
            return $this->writeTables($handle, $tables);
        } finally {
            fclose($handle);
        }
    }

    /**
     * Drops the given tables, then creates the snapshot's tables again with
     * their rows.
     *
     * @param list<string> $dropTables the tables currently in the snapshot's scope
     */
    #[\NoDiscard]
    public function restore(string $file, array $dropTables): ?RestoreSnapshotFailure
    {
        $handle = @fopen($file, 'rb');
        if (false === $handle) {
            return RestoreSnapshotFailure::FileNotOpened;
        }

        try {
            if (self::GUARD !== fgets($handle)) {
                return RestoreSnapshotFailure::NotASnapshot;
            }
            $connection = $this->persistence->connection();
            $connection->executeStatement('SET FOREIGN_KEY_CHECKS = 0');

            try {
                return $this->restoreTables($connection, $handle, $dropTables);
            } finally {
                $connection->executeStatement('SET FOREIGN_KEY_CHECKS = 1');
            }
        } catch (DbalException $e) {
            return $this->restoreFailed($e);
        } finally {
            fclose($handle);
        }
    }

    /**
     * @param resource     $handle
     * @param list<string> $tables
     */
    #[\NoDiscard]
    private function writeTables(mixed $handle, array $tables): ?TakeSnapshotFailure
    {
        if (!self::write($handle, self::GUARD)) {
            return TakeSnapshotFailure::FileNotWritten;
        }
        $connection = $this->persistence->connection();

        try {
            foreach ($tables as $table) {
                if (!self::isName($table)) {
                    return TakeSnapshotFailure::InvalidTableName;
                }
                $create = $connection->fetchNumeric('SHOW CREATE TABLE '.self::quote($table));
                if (false === $create || !is_string($create[1] ?? null)) {
                    return TakeSnapshotFailure::DefinitionMissing;
                }
                $columns = [];
                foreach ($connection->fetchAllAssociative('SHOW COLUMNS FROM '.self::quote($table)) as $column) {
                    if (!is_string($column['Field'] ?? null) || !self::isName($column['Field'])) {
                        return TakeSnapshotFailure::UnexpectedColumnList;
                    }
                    // The database computes generated columns and refuses
                    // values for them, so the rows leave them out.
                    $extra = $column['Extra'] ?? '';
                    if (!is_string($extra) || !str_contains(strtoupper($extra), 'GENERATED')) {
                        $columns[] = $column['Field'];
                    }
                }
                $failure = self::writeLine($handle, ['table' => $table, 'create' => $create[1], 'columns' => $columns]);
                if (null !== $failure) {
                    return $failure;
                }
                $select = 'SELECT '.implode(', ', array_map(self::quote(...), $columns)).' FROM '.self::quote($table);
                foreach ($connection->iterateNumeric($select) as $row) {
                    $failure = self::writeLine($handle, ['row' => array_map(self::encode(...), $row)]);
                    if (null !== $failure) {
                        return $failure;
                    }
                }
            }
        } catch (DbalException $e) {
            $this->logger->error('Taking the snapshot failed', ['exception' => $e]);

            return TakeSnapshotFailure::DatabaseFailed;
        }

        return self::writeLine($handle, ['end' => count($tables)]);
    }

    /**
     * @param resource     $handle
     * @param list<string> $dropTables
     */
    #[\NoDiscard]
    private function restoreTables(Connection $connection, mixed $handle, array $dropTables): ?RestoreSnapshotFailure
    {
        try {
            foreach ($dropTables as $table) {
                if (!self::isName($table)) {
                    return RestoreSnapshotFailure::InvalidTableName;
                }
                $connection->executeStatement('DROP TABLE IF EXISTS '.self::quote($table));
            }
        } catch (DbalException $e) {
            return $this->restoreFailed($e);
        }
        $table = null;
        $columns = [];
        $rows = [];
        while (false !== ($line = fgets($handle))) {
            try {
                $entry = json_decode($line, true, 512, JSON_THROW_ON_ERROR);
            } catch (\JsonException) {
                return RestoreSnapshotFailure::InvalidLine;
            }
            if (!is_array($entry)) {
                return RestoreSnapshotFailure::InvalidLine;
            }
            if (isset($entry['row']) && is_array($entry['row']) && null !== $table) {
                $row = [];
                foreach ($entry['row'] as $value) {
                    $decoded = self::decode($value);
                    if ($decoded instanceof RestoreSnapshotFailure) {
                        return $decoded;
                    }
                    $row[] = $decoded->value;
                }
                $rows[] = $row;
                if (count($rows) >= self::ROWS_PER_INSERT) {
                    $failure = $this->insert($connection, $table, $columns, $rows);
                    if (null !== $failure) {
                        return $failure;
                    }
                    $rows = [];
                }

                continue;
            }
            if (null !== $table) {
                $failure = $this->insert($connection, $table, $columns, $rows);
                if (null !== $failure) {
                    return $failure;
                }
                $rows = [];
            }
            if (isset($entry['end'])) {
                return null;
            }
            if (!is_string($entry['table'] ?? null) || !is_string($entry['create'] ?? null) || !is_array($entry['columns'] ?? null)) {
                return RestoreSnapshotFailure::InvalidTableLine;
            }
            $table = $entry['table'];
            if (!self::isName($table)) {
                return RestoreSnapshotFailure::InvalidTableName;
            }
            $columns = array_values(array_filter($entry['columns'], is_string(...)));
            foreach ($columns as $column) {
                if (!self::isName($column)) {
                    return RestoreSnapshotFailure::InvalidColumnName;
                }
            }

            try {
                $connection->executeStatement('DROP TABLE IF EXISTS '.self::quote($table));
                $connection->executeStatement($entry['create']);
            } catch (DbalException $e) {
                return $this->restoreFailed($e);
            }
        }

        return RestoreSnapshotFailure::Incomplete;
    }

    /**
     * @param list<string>                      $columns valid names
     * @param list<list<null|float|int|string>> $rows
     */
    #[\NoDiscard]
    private function insert(Connection $connection, string $table, array $columns, array $rows): ?RestoreSnapshotFailure
    {
        if ([] === $rows) {
            return null;
        }
        $placeholders = '('.implode(', ', array_fill(0, count($columns), '?')).')';

        try {
            $connection->executeStatement(
                sprintf(
                    'INSERT INTO %s (%s) VALUES %s',
                    self::quote($table),
                    implode(', ', array_map(self::quote(...), $columns)),
                    implode(', ', array_fill(0, count($rows), $placeholders)),
                ),
                array_merge(...$rows),
            );
        } catch (DbalException $e) {
            return $this->restoreFailed($e);
        }

        return null;
    }

    #[\NoDiscard]
    private function restoreFailed(DbalException $e): RestoreSnapshotFailure
    {
        $this->logger->critical('Restoring the snapshot failed', ['exception' => $e]);

        return RestoreSnapshotFailure::DatabaseFailed;
    }

    /**
     * @param resource $handle
     */
    private static function write(mixed $handle, string $line): bool
    {
        return false !== @fwrite($handle, $line);
    }

    /**
     * @param resource             $handle
     * @param array<string, mixed> $entry
     */
    #[\NoDiscard]
    private static function writeLine(mixed $handle, array $entry): ?TakeSnapshotFailure
    {
        try {
            $line = json_encode($entry, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n";
        } catch (\JsonException) {
            return TakeSnapshotFailure::ValueNotEncoded;
        }

        return self::write($handle, $line) ? null : TakeSnapshotFailure::FileNotWritten;
    }

    private static function encode(mixed $value): mixed
    {
        if (is_string($value) && !mb_check_encoding($value, 'UTF-8')) {
            return ['b64' => base64_encode($value)];
        }

        return $value;
    }

    #[\NoDiscard]
    private static function decode(mixed $value): RestoreSnapshotFailure|SnapshotValue
    {
        if (is_array($value) && is_string($value['b64'] ?? null)) {
            $bytes = base64_decode($value['b64'], true);

            return false === $bytes ? RestoreSnapshotFailure::InvalidValue : new SnapshotValue($bytes);
        }
        if (null === $value || is_int($value) || is_float($value) || is_string($value)) {
            return new SnapshotValue($value);
        }

        return RestoreSnapshotFailure::InvalidValue;
    }

    private static function isName(string $name): bool
    {
        return 1 === preg_match('/^[A-Za-z0-9_]{1,64}$/', $name);
    }

    /**
     * Quotes a name that isName() accepted.
     */
    private static function quote(string $name): string
    {
        return '`'.$name.'`';
    }
}
