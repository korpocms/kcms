<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveEventFailure implements Failure
{
    /** No event has this ID. */
    case UnknownEvent;

    /** The title is blank. */
    case TitleMissing;

    /** The event ends before it starts, or a timed event ends when it starts. */
    case EndsBeforeStart;

    /** No Verbindlichkeit has this ID. */
    case UnknownObligation;

    /** The repetition ends before the event starts. */
    case InvalidRecurrence;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
