<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SetDateCancelledFailure implements Failure
{
    /** No event has this ID. */
    case UnknownEvent;

    /** The event does not repeat. */
    case NotRepeating;

    /** The date is before the first or after the last day of the series. */
    case OutsideSeries;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
