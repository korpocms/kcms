<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The runner lock could not be released; it expires on its own. The
 * details are logged where it happens.
 */
enum ReleaseLockFailure implements Failure
{
    /** The database refused the statement or could not be reached. */
    case DatabaseFailed;
}
