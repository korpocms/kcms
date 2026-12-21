<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

/**
 * Takes and restores snapshots of database tables for the update window
 * (ADR 018): the definition and every row of each table, written to one
 * file in the data directory's tmp/.
 *
 * The file starts with a PHP line that ends the script, so a request for
 * it, should the deny rule of kcms/ ever fail, outputs nothing (ADR 019).
 * Every other line is one JSON document: a table with its CREATE TABLE
 * statement and columns, or one row of the table before it. Strings that
 * are not UTF-8 are stored as Base64.
 *
 * MariaDB and MySQL commit schema changes immediately, so a restore drops
 * the tables in scope, which includes tables a failed migration created,
 * and creates the snapshot's tables again with their rows. Foreign key
 * checks are off meanwhile, because tables are restored one by one.
 */
final readonly class DatabaseSnapshot
{
    private const string GUARD = "<?php exit; ?>\n";

    private const int ROWS_PER_INSERT = 200;

    public function __construct(private Persistence $persistence) {}

    /**
     * The base tables of the database, sorted by name.
     *
     * @return list<string>
     */
    public function tables(): array
    {
        $tables = [];
        foreach ($this->persistence->connection()->fetchAllNumeric('SHOW FULL TABLES') as $row) {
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
    public function take(array $tables, string $file): void
    {
        $connection = $this->persistence->connection();
        $handle = @fopen($file, 'wb');
        if (false === $handle) {
            throw new \RuntimeException(sprintf('Cannot write the snapshot %s.', $file));
        }

        try {
            self::write($handle, self::GUARD);
            foreach ($tables as $table) {
                $create = $connection->fetchNumeric('SHOW CREATE TABLE '.self::identifier($table));
                if (false === $create || !is_string($create[1] ?? null)) {
                    throw new \RuntimeException(sprintf('Cannot read the definition of the table %s.', $table));
                }
                $columns = array_map(
                    static fn (array $column): string => is_string($column['Field'] ?? null) ? $column['Field'] : throw new \RuntimeException('Unexpected column list.'),
                    $connection->fetchAllAssociative('SHOW COLUMNS FROM '.self::identifier($table)),
                );
                self::write($handle, self::line(['table' => $table, 'create' => $create[1], 'columns' => $columns]));
                foreach ($connection->iterateNumeric('SELECT * FROM '.self::identifier($table)) as $row) {
                    self::write($handle, self::line(['row' => array_map(self::encode(...), $row)]));
                }
            }
            self::write($handle, self::line(['end' => count($tables)]));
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
    public function restore(string $file, array $dropTables): void
    {
        $handle = @fopen($file, 'rb');
        if (false === $handle || self::GUARD !== fgets($handle)) {
            throw new \RuntimeException(sprintf('Cannot read the snapshot %s.', $file));
        }
        $connection = $this->persistence->connection();
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS = 0');

        try {
            foreach ($dropTables as $table) {
                $connection->executeStatement('DROP TABLE IF EXISTS '.self::identifier($table));
            }
            $table = null;
            $columns = [];
            $rows = [];
            $complete = false;
            while (false !== ($line = fgets($handle))) {
                $entry = json_decode($line, true, 512, JSON_THROW_ON_ERROR);
                if (!is_array($entry)) {
                    throw new \RuntimeException('Invalid snapshot line.');
                }
                if (isset($entry['row']) && is_array($entry['row']) && null !== $table) {
                    $rows[] = array_values(array_map(self::decode(...), $entry['row']));
                    if (count($rows) >= self::ROWS_PER_INSERT) {
                        $this->insert($table, $columns, $rows);
                        $rows = [];
                    }

                    continue;
                }
                if (null !== $table) {
                    $this->insert($table, $columns, $rows);
                    $rows = [];
                }
                if (isset($entry['end'])) {
                    $complete = true;

                    break;
                }
                if (!is_string($entry['table'] ?? null) || !is_string($entry['create'] ?? null) || !is_array($entry['columns'] ?? null)) {
                    throw new \RuntimeException('Invalid snapshot table line.');
                }
                $table = $entry['table'];
                $columns = array_values(array_filter($entry['columns'], is_string(...)));
                $connection->executeStatement('DROP TABLE IF EXISTS '.self::identifier($table));
                $connection->executeStatement($entry['create']);
            }
            if (!$complete) {
                throw new \RuntimeException(sprintf('The snapshot %s is incomplete.', $file));
            }
        } finally {
            fclose($handle);
            $connection->executeStatement('SET FOREIGN_KEY_CHECKS = 1');
        }
    }

    /**
     * @param list<string>                      $columns
     * @param list<list<null|float|int|string>> $rows
     */
    private function insert(string $table, array $columns, array $rows): void
    {
        if ([] === $rows) {
            return;
        }
        $placeholders = '('.implode(', ', array_fill(0, count($columns), '?')).')';
        $this->persistence->connection()->executeStatement(
            sprintf(
                'INSERT INTO %s (%s) VALUES %s',
                self::identifier($table),
                implode(', ', array_map(self::identifier(...), $columns)),
                implode(', ', array_fill(0, count($rows), $placeholders)),
            ),
            array_merge(...$rows),
        );
    }

    /**
     * @param resource $handle
     */
    private static function write(mixed $handle, string $line): void
    {
        if (false === @fwrite($handle, $line)) {
            throw new \RuntimeException('Cannot write the snapshot; the disk may be full.');
        }
    }

    /**
     * @param array<string, mixed> $entry
     */
    private static function line(array $entry): string
    {
        return json_encode($entry, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n";
    }

    private static function encode(mixed $value): mixed
    {
        if (is_string($value) && !mb_check_encoding($value, 'UTF-8')) {
            return ['b64' => base64_encode($value)];
        }

        return $value;
    }

    private static function decode(mixed $value): float|int|string|null
    {
        if (is_array($value) && is_string($value['b64'] ?? null)) {
            $bytes = base64_decode($value['b64'], true);

            return false === $bytes ? throw new \RuntimeException('Invalid snapshot value.') : $bytes;
        }
        if (null === $value || is_int($value) || is_float($value) || is_string($value)) {
            return $value;
        }

        throw new \RuntimeException('Invalid snapshot value.');
    }

    private static function identifier(string $name): string
    {
        if (1 !== preg_match('/^[A-Za-z0-9_]{1,64}$/', $name)) {
            throw new \InvalidArgumentException(sprintf('Invalid table or column name "%s".', $name));
        }

        return '`'.$name.'`';
    }
}
