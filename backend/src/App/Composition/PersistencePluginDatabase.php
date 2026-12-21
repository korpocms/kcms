<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\PluginApi\PluginDatabase;

/**
 * The plugin context's access to a plugin's own tables (ADR 008, ADR 011),
 * through the installation's database connection. It scopes table names
 * by the plugin's prefix; it does not stop a plugin from naming other
 * tables in its SQL, because plugins are trusted code (ADR 009).
 */
final readonly class PersistencePluginDatabase implements PluginDatabase
{
    private const string TABLE_NAME = '/^[a-z][a-z0-9_]*$/D';

    private const int MAX_TABLE_LENGTH = 64;

    public function __construct(
        private Persistence $persistence,
        private string $tablePrefix,
    ) {}

    public function table(string $name): string
    {
        $table = $this->tablePrefix.$name;
        if (1 !== preg_match(self::TABLE_NAME, $name) || strlen($table) > self::MAX_TABLE_LENGTH) {
            throw new \InvalidArgumentException(sprintf('Invalid table name "%s"; use lower case letters, digits, and underscores.', $name));
        }

        return $table;
    }

    public function fetchAll(string $sql, array $parameters = []): array
    {
        return $this->persistence->fetchAll($sql, self::parameters($parameters));
    }

    public function execute(string $sql, array $parameters = []): int
    {
        return $this->persistence->executeStatement($sql, self::parameters($parameters));
    }

    /**
     * @param list<null|bool|float|int|string> $parameters
     *
     * @return list<null|int|string>
     */
    private static function parameters(array $parameters): array
    {
        return array_map(static fn (bool|float|int|string|null $value): int|string|null => match (true) {
            is_bool($value) => (int) $value,
            is_float($value) => (string) $value,
            default => $value,
        }, $parameters);
    }
}
