<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum RevokeDeviceFailure implements Failure
{
    /** The account has no active device with this ID. */
    case NotFound;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
