<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeletePhotoFailure implements Failure
{
    /** The file could not be read or written; the error is logged. */
    case StorageFailed;
}
