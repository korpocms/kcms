<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum EventBySlugFailure implements Failure
{
    /** No event has this ID. */
    case UnknownEvent;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
