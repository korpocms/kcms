<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the runner lock was not taken. The details of the database are
 * logged where it happens.
 */
enum AcquireLockFailure implements Failure
{
    /** Another runner holds the lock, and it has not expired. */
    case HeldByAnotherRunner;

    /** The system has no source of randomness for the token. */
    case RandomnessUnavailable;

    /** The database refused a statement or could not be reached. */
    case DatabaseFailed;
}
