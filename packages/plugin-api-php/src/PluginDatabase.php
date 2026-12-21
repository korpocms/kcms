<?php

declare(strict_types=1);

namespace Kcms\PluginApi;

/**
 * Plain SQL access to the plugin's own tables (ADR 008). The plugin
 * creates them with its migrations and names them through table(). Values
 * always go into parameters, never into the SQL text.
 */
interface PluginDatabase
{
    /**
     * The full name of one of the plugin's tables: the plugin's prefix
     * "plugin_<plugin-id>_" and the given name, such as "plugin_example_note"
     * for "note". Hyphens of the plugin ID become underscores.
     *
     * @param string $name lower case letters, digits, and underscores
     */
    public function table(string $name): string;

    /**
     * The rows of one query, each as an array by column name.
     *
     * @param list<null|bool|float|int|string> $parameters values for the positional placeholders "?"
     *
     * @return list<array<string, mixed>>
     */
    public function fetchAll(string $sql, array $parameters = []): array;

    /**
     * Runs one statement and returns the number of affected rows.
     *
     * @param list<null|bool|float|int|string> $parameters values for the positional placeholders "?"
     */
    public function execute(string $sql, array $parameters = []): int;
}
