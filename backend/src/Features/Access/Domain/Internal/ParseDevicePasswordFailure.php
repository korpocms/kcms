<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseDevicePasswordFailure implements Failure
{
    /** No device password looks like this. */
    case Malformed;
}
