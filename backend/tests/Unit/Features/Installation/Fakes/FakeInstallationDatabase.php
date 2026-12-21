<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Fakes;

use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\DatabaseSuggestion;
use Kcms\Features\Installation\Domain\Model\SchemaStep;
use Kcms\Features\Installation\Domain\Ports\InstallationDatabase;
use Kcms\Features\Installation\Domain\Ports\MigrateDatabaseFailure;
use Kcms\Features\Installation\Domain\Ports\SaveDatabaseFailure;
use Kcms\Features\Installation\Domain\Ports\TestConnectionFailed;
use Kcms\Features\Installation\Domain\Ports\TestDatabaseError;
use Kcms\Features\Installation\Domain\Ports\TestDatabaseFailure;
use Kcms\Features\Installation\Domain\Ports\TestPrivilegeMissing;

/**
 * Accepts connections with the password "secret". With "no-ddl" the user
 * connects but may not change the schema, with "no-cache" the cache
 * configuration is invalid.
 */
final class FakeInstallationDatabase implements InstallationDatabase
{
    public ?DatabaseConnection $saved = null;

    public int $migrations = 0;

    public ?DatabaseSuggestion $suggestion = null;

    public ?SaveDatabaseFailure $saveFailure = null;

    public ?MigrateDatabaseFailure $migrateFailure = null;

    public function test(DatabaseConnection $connection): ?TestDatabaseFailure
    {
        return match ($connection->password) {
            'secret' => null,
            'no-ddl' => new TestPrivilegeMissing(SchemaStep::CreateTables, 'CREATE command denied'),
            'no-cache' => TestDatabaseError::ConfigurationInvalid,
            default => new TestConnectionFailed(null, 'Access denied'),
        };
    }

    public function save(DatabaseConnection $connection): ?SaveDatabaseFailure
    {
        if (null === $this->saveFailure) {
            $this->saved = $connection;
        }

        return $this->saveFailure;
    }

    public function suggestion(): ?DatabaseSuggestion
    {
        return $this->suggestion;
    }

    public function migrate(): array|MigrateDatabaseFailure
    {
        if (null !== $this->migrateFailure) {
            return $this->migrateFailure;
        }
        ++$this->migrations;

        return 1 === $this->migrations ? ['Version1'] : [];
    }
}
