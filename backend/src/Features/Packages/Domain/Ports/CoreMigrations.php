<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * Runs the core migrations of a release directory, core_migrations as
 * history table (ADR 007).
 */
interface CoreMigrations
{
    /**
     * @return list<string>|MigrateCoreFailure the versions that ran
     */
    #[\NoDiscard]
    public function migrate(string $codeDirectory): array|MigrateCoreFailure;
}
