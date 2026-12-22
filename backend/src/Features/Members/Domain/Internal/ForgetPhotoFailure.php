<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ForgetPhotoFailure implements Failure
{
    /** The file could not be deleted; the error is logged. */
    case StorageFailed;
}
