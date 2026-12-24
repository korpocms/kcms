<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

enum UploadRefused implements UploadFailure
{
    /** No directory has this ID, or the principal may not read it (ADR 039). */
    case UnknownDirectory;

    /** The principal may read the directory but not write it, or create roots without files.manage. */
    case NotPermitted;

    /** The name is not allowed (NodeName). */
    case InvalidName;

    /** A backup runs, so an existing file may not be replaced now (ADR 020). */
    case MaintenanceInProgress;

    /** Whether a backup runs could not be told; the error is logged. */
    case MaintenanceLockFailed;

    /** The storage would have less free space than the margin after the upload. */
    case InsufficientSpace;

    /** The system could not provide random bytes for the ID. */
    case RandomnessFailed;

    /** The file could not be stored; the error is logged. */
    case StorageFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
