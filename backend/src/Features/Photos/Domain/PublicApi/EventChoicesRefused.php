<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

enum EventChoicesRefused implements EventChoicesFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The feature that owns events could not read them. */
    case EventsUnavailable;
}
