<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum AddMediaFailure implements Failure
{
    /** The file is no JPEG, PNG, or WebP, or cannot be read. */
    case UnsupportedImage;

    /** A side has more than 4000 pixels. */
    case TooLarge;

    /** The server cannot process images: PHP lacks gd with JPEG support. */
    case ProcessingUnavailable;

    /** The system could not provide random bytes for an ID. */
    case RandomnessFailed;

    /** A file could not be written; the error is logged. */
    case StorageFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
