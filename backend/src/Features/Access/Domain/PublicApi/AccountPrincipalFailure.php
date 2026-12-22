<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum AccountPrincipalFailure implements Failure
{
    /** The stored user ID is no valid user reference. */
    case CorruptUserId;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
