<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum AccountChoicesUnavailable implements AccountChoicesFailure
{
    /** The feature that owns accounts could not read them. */
    case AccountsUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
