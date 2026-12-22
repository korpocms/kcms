<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum OpenLogFailure implements Failure
{
    /** The system has no randomness for the correlation ID. */
    case RandomnessUnavailable;
}
