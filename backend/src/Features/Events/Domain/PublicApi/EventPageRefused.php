<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

enum EventPageRefused implements EventPageFailure
{
    /** No event has this ID. */
    case UnknownEvent;

    /** A series has more dates than can be expanded; the error is logged. */
    case TooManyOccurrences;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
