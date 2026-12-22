<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SweepFailure implements Failure
{
    /** The storage could not be read; the error is logged. */
    case StorageFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
