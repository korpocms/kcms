<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ResolveDeviceFailure implements Failure
{
    /** No device has this password, or it was revoked more than 90 days ago. */
    case UnknownDevice;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
