<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum SavePhotoRefused implements SavePhotoFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** Not a JPEG, PNG, or WebP image, or one whose header does not match. */
    case UnsupportedImage;

    /** Larger than 700 KB or 4000 pixels on a side. */
    case TooLarge;

    /** The database or the file storage could not be used; the error is logged. */
    case Unavailable;
}
