<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum SavePhotoRefused implements SavePhotoFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** Not a JPEG, PNG, or WebP image. */
    case UnsupportedImage;

    /** Larger than the limit. */
    case TooLarge;

    /** The database or the file storage could not be used; the error is logged. */
    case Unavailable;
}
