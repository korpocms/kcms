<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The snapshot of the update window (ADR 018): all tables, never the log,
 * the scheduler state, or the update state itself.
 */
interface DatabaseBackup
{
    /**
     * Writes the snapshot to the file. Null on success.
     */
    #[\NoDiscard]
    public function take(string $file): ?TakeBackupFailure;

    /**
     * Drops the tables in scope, including tables created since, and
     * restores those of the snapshot. Null on success.
     */
    #[\NoDiscard]
    public function restore(string $file): ?RestoreBackupFailure;
}
