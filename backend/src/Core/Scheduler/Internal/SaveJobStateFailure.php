<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * A job state could not be saved. The details are logged where it
 * happens.
 */
enum SaveJobStateFailure implements Failure
{
    /** The database refused the statement or could not be reached. */
    case DatabaseFailed;
}
