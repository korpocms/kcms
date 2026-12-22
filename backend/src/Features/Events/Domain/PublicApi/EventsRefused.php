<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

enum EventsRefused implements EventsFailure
{
    /** The range ends before it starts, or spans more days than allowed. */
    case InvalidRange;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
