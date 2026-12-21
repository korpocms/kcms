<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Fakes;

use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\DatabaseSuggestion;
use Kcms\Features\Installation\Domain\Ports\InstallationDatabase;

/**
 * Accepts connections with the password "secret".
 */
final class FakeInstallationDatabase implements InstallationDatabase
{
    public ?DatabaseConnection $saved = null;

    public int $migrations = 0;

    public ?DatabaseSuggestion $suggestion = null;

    public function test(DatabaseConnection $connection): ?string
    {
        return 'secret' === $connection->password ? null : 'Access denied';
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
