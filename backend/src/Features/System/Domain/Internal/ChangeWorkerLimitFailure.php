<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the worker limit was not changed. The old value, if any, stays.
 */
enum ChangeWorkerLimitFailure implements Failure
{
    /** The limit lies outside 1 to 64. */
    case Invalid;

    /** The limit could not be stored; the error is logged. */
    case StorageFailed;
}
