<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

enum ArchiveRefused implements ArchiveFailure
{
    /** No event has this ID, or the caller may not see it (ADR 039). */
    case UnknownEvent;

    /** A photo is not one of the album's, or is given twice. */
    case UnknownPhoto;

    /** No photo, or more than the most one archive holds, is asked for. */
    case TooManyPhotos;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The archive could not be written; the error is logged. */
    case StorageFailed;

    /** The feature that owns events could not read them. */
    case EventsUnavailable;
}
