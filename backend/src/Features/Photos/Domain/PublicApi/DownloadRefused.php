<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

enum DownloadRefused implements DownloadFailure
{
    /** A photo is not one of the album's, is given twice, or the caller may not see it (ADR 039). */
    case UnknownPhoto;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The feature that owns events could not read them. */
    case EventsUnavailable;
}
