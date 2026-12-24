<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

enum UploadRefused implements UploadFailure
{
    /** No event has this ID, or the caller may not see it (ADR 039). */
    case UnknownEvent;

    /** The file is no JPEG, PNG, or WebP, or cannot be read. */
    case UnsupportedImage;

    /** The image is larger than 4000 pixels on a side. */
    case ImageTooLarge;

    /** The server cannot process images: PHP lacks gd with JPEG support. */
    case ProcessingUnavailable;

    /** The system could not provide random bytes for a new ID. */
    case RandomnessFailed;

    /** A file could not be written; the error is logged. */
    case StorageFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The feature that owns events could not read them. */
    case EventsUnavailable;

    /** The names of the uploaders could not be read. */
    case NamesUnavailable;
}
