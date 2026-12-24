<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum AddPhotoFailure implements Failure
{
    /** The system could not provide random bytes for a new ID. */
    case RandomnessFailed;

    /** The file is no JPEG, PNG, or WebP, or cannot be read. */
    case UnsupportedImage;

    /** The image is larger than 4000 pixels on a side. */
    case TooLarge;

    /** PHP lacks gd with JPEG support. */
    case ProcessingUnavailable;

    /** A file could not be written; the error is logged. */
    case StorageFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
