<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ViewFailure implements Failure
{
    /** The feature that owns the organizations could not read them. */
    case HostsUnavailable;

    /** The feature that owns members could not read them. */
    case MembersUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
