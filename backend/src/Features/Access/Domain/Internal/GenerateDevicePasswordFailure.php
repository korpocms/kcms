<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum GenerateDevicePasswordFailure implements Failure
{
    /** The system's random source failed. */
    case RandomnessFailed;
}
