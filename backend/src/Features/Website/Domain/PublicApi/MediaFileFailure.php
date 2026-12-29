<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum MediaFileFailure implements Failure
{
    /** No image has this ID. */
    case UnknownImage;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
