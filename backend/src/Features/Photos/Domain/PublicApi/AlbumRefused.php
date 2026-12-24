<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

enum AlbumRefused implements AlbumFailure
{
    /** No event has this ID, or the caller may not see it (ADR 039). */
    case UnknownEvent;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The feature that owns events could not read them. */
    case EventsUnavailable;

    /** The names of the uploaders could not be read. */
    case NamesUnavailable;
}
