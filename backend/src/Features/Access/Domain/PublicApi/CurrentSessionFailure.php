<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum CurrentSessionFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
