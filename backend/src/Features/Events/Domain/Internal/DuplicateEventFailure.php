<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DuplicateEventFailure implements Failure
{
    /** No event has this ID. */
    case UnknownEvent;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
