<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

enum StoreNavigationRefused implements StoreNavigationFailure
{
    /** An entry leads to a page that does not exist. */
    case UnknownPage;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
