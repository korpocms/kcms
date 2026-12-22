<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

enum LoginAddressesUnavailable implements LoginAddressesFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
