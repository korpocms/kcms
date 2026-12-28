<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why it is not known whether an account is an administrator.
 */
enum AdministratorFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
