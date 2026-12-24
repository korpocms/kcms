<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum MoveRefused implements MoveFailure
{
    /** No directory or file has this ID, or the principal may not read it (ADR 039). */
    case UnknownEntry;

    /** A directory would move into itself or below itself. */
    case MoveIntoOwnSubtree;

    /** The directory already has another directory or file with this name. */
    case NameTaken;

    /** A backup is running; replacing and deleting wait for it (ADR 020). */
    case MaintenanceInProgress;

    /** Whether a backup runs could not be read; the error is logged. */
    case MaintenanceLockFailed;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
