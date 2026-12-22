<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum DirectoryUnavailable implements DirectoryFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
