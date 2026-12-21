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
     * Connects with these settings and runs a trivial query.
     *
     * @return null|string null if the connection works, otherwise why it failed
     */
    public function test(DatabaseConnection $connection): ?string;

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
