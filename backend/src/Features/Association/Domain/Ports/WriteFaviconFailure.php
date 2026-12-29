<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum WriteFaviconFailure implements Failure
{
    /** The file is no PNG. */
    case NotPng;

    /** The image is not as wide as high. */
    case NotSquare;

    /** The image has more than 256 pixels per side. */
    case TooManyPixels;

    /** The file has more than 200 KB. */
    case TooManyBytes;

    /** The favicon could not be written; the error is logged. */
    case StorageFailed;
}
