<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteFailure implements Failure
{
    /** No directory or file has this ID, or the principal may not read it (ADR 039). */
    case UnknownEntry;

    /** The principal may read the item but not change it. */
    case NotPermitted;

    /** A backup is running; replacing and deleting wait for it (ADR 020). */
    case MaintenanceInProgress;

    /** Whether a backup runs could not be read; the error is logged. */
    case MaintenanceLockFailed;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
