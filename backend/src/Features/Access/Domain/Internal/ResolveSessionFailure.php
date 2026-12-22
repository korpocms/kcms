<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ResolveSessionFailure implements Failure
{
    /** The token is malformed, unknown, or its session expired. */
    case NotFound;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
