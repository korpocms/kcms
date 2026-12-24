<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum DirectoryInfoRefused implements DirectoryInfoFailure
{
    /** No directory has this ID, or the principal may not read it (ADR 039). */
    case UnknownDirectory;

    /** The groups or the names could not be read; the error is logged. */
    case Unavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
