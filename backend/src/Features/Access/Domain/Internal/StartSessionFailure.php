<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum StartSessionFailure implements Failure
{
    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
