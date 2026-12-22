<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

enum SetAdministratorRefused implements SetAdministratorFailure
{
    case UnknownUser;

    /** The last active administrator can be neither blocked nor lose administration. */
    case LastAdministrator;

    /** Nobody changes the administration or block of their own account. */
    case OwnAccount;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
