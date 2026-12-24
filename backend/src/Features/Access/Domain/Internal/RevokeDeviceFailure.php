<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum RevokeDeviceFailure implements Failure
{
    case UnknownDevice;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
