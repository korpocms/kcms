<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum SearchFilesRefused implements SearchFilesFailure
{
    /** A date of a range is no valid day. */
    case InvalidDate;

    /** The names of the people could not be read; the error is logged. */
    case Unavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
