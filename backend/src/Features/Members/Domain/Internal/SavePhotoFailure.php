<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SavePhotoFailure implements Failure
{
    case UnknownMember;

    /** Not a JPEG, PNG, or WebP image, or one whose header does not match. */
    case UnsupportedImage;

    /** Larger than the limit of bytes or pixels. */
    case TooLarge;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The file could not be read or written; the error is logged. */
    case StorageFailed;
}
