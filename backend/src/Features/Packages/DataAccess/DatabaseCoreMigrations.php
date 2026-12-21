<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Database\PublicApi\MigrateFailure;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Features\Packages\Domain\Ports\CoreMigrations;
use Kcms\Features\Packages\Domain\Ports\MigrateCoreFailure;

/**
 * Runs the core migrations of a placed release through the core migration
 * runner: backend/migrations/Core of the release directory, before the
 * release is activated (ADR 018).
 */
final readonly class DatabaseCoreMigrations implements CoreMigrations
{
    public function __construct(private MigrationRunner $runner) {}

    #[\NoDiscard]
    public function migrate(string $codeDirectory): array|MigrateCoreFailure
    {
        $versions = $this->runner->migrate(new MigrationSet(MigrationSet::CORE_HISTORY_TABLE, MigrationSet::CORE_NAMESPACE, $codeDirectory.'/backend/migrations/Core'));
        if (!$versions instanceof MigrateFailure) {
            return $versions;
        }

        return match ($versions) {
            MigrateFailure::DirectoryMissing => MigrateCoreFailure::DirectoryMissing,
            MigrateFailure::MigrationFailed => MigrateCoreFailure::MigrationFailed,
            MigrateFailure::DatabaseFailed => MigrateCoreFailure::DatabaseFailed,
        };
    }
}
