<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

enum EventRefused implements EventFailure
{
    /** No event has this ID. */
    case UnknownEvent;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
