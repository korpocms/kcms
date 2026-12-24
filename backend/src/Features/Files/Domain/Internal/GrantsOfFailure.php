<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum GrantsOfFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
