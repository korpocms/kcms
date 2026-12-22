<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum DeleteRefused implements DeleteFailure
{
    /** No directory or file has this ID, or the principal may not read it (ADR 039). */
    case UnknownEntry;

    /** A backup is running; replacing and deleting wait for it (ADR 020). */
    case MaintenanceInProgress;

    /** Whether a backup runs could not be read; the error is logged. */
    case MaintenanceLockFailed;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
