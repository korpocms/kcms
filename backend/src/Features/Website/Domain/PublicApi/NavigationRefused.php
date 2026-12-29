<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

enum NavigationRefused implements NavigationFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
