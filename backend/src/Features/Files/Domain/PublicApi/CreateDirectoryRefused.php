<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum CreateDirectoryRefused implements CreateDirectoryFailure
{
    /** No directory has this ID, or the principal may not read it (ADR 039). */
    case UnknownDirectory;

    /** The name is not allowed (NodeName). */
    case InvalidName;

    /** The system could not provide random bytes for the ID. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
