<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\DatabaseSuggestion;
use Kcms\Features\Installation\Domain\Model\DatabaseTestFailure;

/**
 * The database connection of the installation and its core schema.
 */
interface InstallationDatabase
{
    /**
     * Connects with these settings and tries the schema changes the
     * migrations make; null if both work.
     */
    public function test(DatabaseConnection $connection): ?DatabaseTestFailure;

    /**
     * Writes the connection to the configuration of the installation.
     */
    public function save(DatabaseConnection $connection): void;

    /**
     * Connection fields to offer the claimant: only in a development
     * release, from its configuration or environment; otherwise null.
     */
    public function suggestion(): ?DatabaseSuggestion;

    /**
     * Runs every core migration that has not run yet on the saved
     * connection.
     *
     * @return list<string> the versions that ran
     */
    public function migrate(): array;
}
