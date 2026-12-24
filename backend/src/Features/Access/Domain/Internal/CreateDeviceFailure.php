<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum CreateDeviceFailure implements Failure
{
    case InvalidName;

    case TooManyDevices;

    /** The account was deleted in the meantime. */
    case UnknownUser;

    /** The system's random source failed. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
