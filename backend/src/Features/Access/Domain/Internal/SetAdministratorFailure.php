<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SetAdministratorFailure implements Failure
{
    case UnknownUser;

    /** The user is the last active administrator. */
    case LastAdministrator;

    /** The account is the caller's own. */
    case OwnAccount;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
