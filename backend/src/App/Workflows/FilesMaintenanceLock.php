<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Files\Domain\Extensions\MaintenanceLock;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLockFailure;

/**
 * Tells the Dateiablage whether a backup runs (ADR 040). No backup exists
 * yet, so it is never locked; the backups of ADR 020 will lock it while
 * they copy files after their database dump.
 */
final readonly class FilesMaintenanceLock implements MaintenanceLock
{
    #[\NoDiscard]
    public function isLocked(): bool|MaintenanceLockFailure
    {
        return false;
    }
}
