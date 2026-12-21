<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Fakes;

use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\DatabaseSuggestion;
use Kcms\Features\Installation\Domain\Model\DatabaseTestFailure;
use Kcms\Features\Installation\Domain\Model\DatabaseTestProblem;
use Kcms\Features\Installation\Domain\Ports\InstallationDatabase;

/**
 * Accepts connections with the password "secret". With "no-ddl" the user
 * connects but may not change the schema.
 */
final class FakeInstallationDatabase implements InstallationDatabase
{
    public ?DatabaseConnection $saved = null;

    public int $migrations = 0;

    public ?DatabaseSuggestion $suggestion = null;

    public function test(DatabaseConnection $connection): ?DatabaseTestFailure
    {
        return match ($connection->password) {
            'secret' => null,
            'no-ddl' => new DatabaseTestFailure(DatabaseTestProblem::PrivilegeMissing, 'The database user may not create tables: CREATE command denied'),
            default => new DatabaseTestFailure(DatabaseTestProblem::ConnectionFailed, 'Access denied'),
        };
    }

    public function save(DatabaseConnection $connection): void
    {
        $this->saved = $connection;
    }

    public function suggestion(): ?DatabaseSuggestion
    {
        return $this->suggestion;
    }

    public function migrate(): array
    {
        ++$this->migrations;

        return 1 === $this->migrations ? ['Version1'] : [];
    }
}
