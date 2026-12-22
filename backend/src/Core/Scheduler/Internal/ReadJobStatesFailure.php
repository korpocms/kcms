<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The job states could not be read. The details are logged where it
 * happens.
 */
enum ReadJobStatesFailure implements Failure
{
    /** The database refused the query or could not be reached. */
    case DatabaseFailed;

    /** A stored job state has an invalid time. */
    case CorruptState;
}
