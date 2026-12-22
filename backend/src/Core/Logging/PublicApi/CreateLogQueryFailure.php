<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum CreateLogQueryFailure implements Failure
{
    /** The minimum level is no PSR-3 level. */
    case UnknownLevel;

    /** The limit is less than one entry. */
    case LimitTooSmall;
}
