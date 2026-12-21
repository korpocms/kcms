<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The snapshot of the update window (ADR 018): all tables, never the log,
 * the scheduler state, or the update state itself.
 */
interface DatabaseBackup
{
    public function take(string $file): void;

    /**
     * Drops the tables in scope, including tables created since, and
     * restores those of the snapshot.
     */
    public function restore(string $file): void;
}
