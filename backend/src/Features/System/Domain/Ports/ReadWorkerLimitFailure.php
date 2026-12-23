<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the stored worker limit could not be read. The error is logged.
 */
enum ReadWorkerLimitFailure implements Failure
{
    case FileUnreadable;

    /** The file holds no worker limit from 1 to 64. */
    case FileInvalid;
}
