<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum RevokeDeviceFailure implements Failure
{
    /** The caller is anonymous; a device belongs to an account. */
    case NotLoggedIn;

    /** The caller has no active device with this ID. */
    case UnknownDevice;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
