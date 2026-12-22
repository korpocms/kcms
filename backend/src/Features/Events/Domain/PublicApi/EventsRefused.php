<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

enum EventsRefused implements EventsFailure
{
    /** No semester has this ID. */
    case UnknownSemester;

    /** The semesters could not be read. */
    case SemestersUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
