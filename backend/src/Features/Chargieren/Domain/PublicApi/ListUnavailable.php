<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum ListUnavailable implements ListFailure
{
    /** The feature that owns the organizations could not read them. */
    case HostsUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
