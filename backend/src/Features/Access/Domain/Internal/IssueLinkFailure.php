<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum IssueLinkFailure implements Failure
{
    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** config/instance.php cannot be read; the failure is logged. */
    case ConfigurationFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
