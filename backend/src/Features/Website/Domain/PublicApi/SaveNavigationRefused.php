<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

enum SaveNavigationRefused implements SaveNavigationFailure
{
    /** An entry leads to a page that does not exist. */
    case UnknownPage;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
