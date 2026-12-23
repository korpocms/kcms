<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum CreateDeviceFailure implements Failure
{
    /** The caller is anonymous; a device belongs to an account. */
    case NotLoggedIn;

    /** The name is empty or too long. */
    case InvalidName;

    /** The account has 10 active devices already. */
    case TooManyDevices;

    /** The system's random source failed. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
