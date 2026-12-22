<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Extensions;

/**
 * Whether a backup runs (ADR 020, ADR 040). A backup copies the files
 * after its database dump, so while it runs the Dateiablage refuses to
 * replace or delete files in place. App/Workflows implements it.
 */
interface MaintenanceLock
{
    #[\NoDiscard]
    public function isLocked(): bool|MaintenanceLockFailure;
}
