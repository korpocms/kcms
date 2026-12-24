<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The worker limit was not changed. The old value, if any, stays.
 */
enum SaveWorkerLimitRefused implements SaveWorkerLimitFailure
{
    /** The limit lies outside 1 to 64. */
    case WorkerLimitInvalid;

    /** The limit could not be stored; the error is logged. */
    case StorageFailed;
}
