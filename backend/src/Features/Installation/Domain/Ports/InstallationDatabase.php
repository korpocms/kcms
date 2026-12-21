<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\DatabaseSuggestion;

/**
 * The database connection of the installation and its core schema.
 */
interface InstallationDatabase
{
    /**
     * Connects with these settings and tries the schema changes the
     * migrations make; null if both work.
     */
    #[\NoDiscard]
    public function test(DatabaseConnection $connection): ?TestDatabaseFailure;

    /**
     * Writes the connection to the configuration of the installation;
     * null on success.
     */
    #[\NoDiscard]
    public function save(DatabaseConnection $connection): ?SaveDatabaseFailure;

    /**
     * Connection fields to offer the claimant: only in a development
     * release, from its configuration or environment; otherwise null.
     * Null as well if the configuration cannot be read, which is logged:
     * the suggestion is a convenience, and the database step reports the
     * error.
     */
    public function suggestion(): ?DatabaseSuggestion;

    /**
     * Runs every core migration that has not run yet on the saved
     * connection.
     *
     * @return list<string>|MigrateDatabaseFailure the versions that ran
     */
    #[\NoDiscard]
    public function migrate(): array|MigrateDatabaseFailure;
}
