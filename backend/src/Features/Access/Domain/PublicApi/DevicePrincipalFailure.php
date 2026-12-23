<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum DevicePrincipalFailure implements Failure
{
    /** No device has this password, or it was revoked more than 90 days ago. */
    case UnknownDevice;

    /** The stored user ID is no valid user reference. */
    case CorruptUserId;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
