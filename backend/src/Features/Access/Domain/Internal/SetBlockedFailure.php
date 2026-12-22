<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SetBlockedFailure implements Failure
{
    case UnknownUser;

    /** The user is the last active administrator. */
    case LastAdministrator;

    /** The account is the caller's own. */
    case OwnAccount;

    /** The account has no member and is no administrator, and only administrators may lack one. */
    case NoMember;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
