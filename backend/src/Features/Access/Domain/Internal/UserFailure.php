<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum UserFailure implements Failure
{
    case UnknownUser;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
