<?php

declare(strict_types=1);

namespace Kcms\Core\Images\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum DecodeImageFailure implements Failure
{
    /** PHP lacks gd with JPEG support. */
    case ProcessingUnavailable;

    /** The file is no JPEG, PNG, or WebP, or cannot be read. */
    case UnsupportedImage;

    /** The image is larger than the accepted pixels on a side. */
    case TooLarge;
}
