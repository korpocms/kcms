<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

enum GroupPermissionsUnavailable implements GroupPermissionsFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
