<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum SetGrantsRefused implements SetGrantsFailure
{
    /** No directory has this ID, or the principal may not read it (ADR 039). */
    case UnknownDirectory;

    /** A group is neither a position nor a status, or no longer exists and is not granted already. */
    case UnknownGroup;

    /** The groups could not be read; the error is logged. */
    case Unavailable;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
