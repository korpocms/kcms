<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteStatusFailure implements Failure
{
    case UnknownStatus;

    case StatusInUse;

    /** Another feature could not remove what it keeps about the status; the error is logged. */
    case ListenerFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
