<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum AddDeviceFailure implements Failure
{
    /** The account already has as many active devices as it may. */
    case TooManyDevices;

    /** The account was deleted in the meantime. */
    case UnknownUser;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
