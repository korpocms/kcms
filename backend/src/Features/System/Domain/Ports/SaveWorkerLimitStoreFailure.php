<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the worker limit could not be stored. The old value, if any, is
 * unchanged; the error is logged.
 */
enum SaveWorkerLimitStoreFailure implements Failure
{
    case FileNotWritten;

    case FileNotDeleted;
}
