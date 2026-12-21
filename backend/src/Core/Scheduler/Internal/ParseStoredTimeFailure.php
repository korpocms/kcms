<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * A stored time is not a DATETIME value in UTC.
 */
enum ParseStoredTimeFailure implements Failure
{
    case Malformed;
}
