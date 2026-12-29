<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum StoreMediaFailure implements Failure
{
    /** The file is no JPEG, PNG, or WebP, or cannot be read. */
    case UnsupportedImage;

    /** A side has more than 4000 pixels. */
    case TooLarge;

    /** The server cannot process images: PHP lacks gd with JPEG support. */
    case ProcessingUnavailable;

    /** A file could not be written; the error is logged. */
    case StorageFailed;
}
