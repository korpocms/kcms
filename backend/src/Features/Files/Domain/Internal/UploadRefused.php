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

    /** Replacing an existing file is not supported yet. */
    case ReplaceNotSupported;

    /** The storage would have less free space than the margin after the upload. */
    case InsufficientSpace;

    /** The system could not provide random bytes for the ID. */
    case RandomnessFailed;

    /** The file could not be stored; the error is logged. */
    case StorageFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
