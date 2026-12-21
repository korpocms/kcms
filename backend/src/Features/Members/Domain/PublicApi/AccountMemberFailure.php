<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum AccountMemberFailure implements Failure
{
    /** No member is linked to the account. */
    case NotLinked;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
