<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Features\Packages\Domain\Ports\CoreMigrations;

/**
 * Runs the core migrations of a placed release through the core migration
 * runner: backend/migrations/Core of the release directory, before the
 * release is activated (ADR 018).
 */
final readonly class DatabaseCoreMigrations implements CoreMigrations
{
    public function __construct(private MigrationRunner $runner) {}

    public function migrate(string $codeDirectory): array
    {
        return $this->runner->migrate(new MigrationSet(MigrationSet::CORE_HISTORY_TABLE, MigrationSet::CORE_NAMESPACE, $codeDirectory.'/backend/migrations/Core'));
    }
}
