<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum OwnDatesFailure implements Failure
{
    /** The feature that owns the organizations could not read them. */
    case HostsUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
