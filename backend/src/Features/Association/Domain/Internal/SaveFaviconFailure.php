<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveFaviconFailure implements Failure
{
    /** The file is no PNG. */
    case NotPng;

    /** The image is not as wide as high. */
    case NotSquare;

    /** The image has more than 256 pixels per side. */
    case TooManyPixels;

    /** The file has more than 200 KB. */
    case TooManyBytes;

    /** The favicon could not be read or written; the error is logged. */
    case StorageFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** config/instance.php cannot be read; the failure is logged. */
    case ConfigurationFailed;
}
