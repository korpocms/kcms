<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum CreateAdministratorFailure implements Failure
{
    case ClaimMissing;
    case SetupFinished;

    /** The migrations have not run. */
    case NotMigrated;

    case UsersExist;
    case InvalidEmail;

    /** The display name is empty or longer than 100 characters. */
    case InvalidDisplayName;

    case PasswordTooShort;
    case PasswordTooLong;

    /** The account could not be created: the database or the system's randomness failed. */
    case AccountsUnavailable;

    /** The setup record or the setup code file could not be read or written; the error is logged. */
    case StorageFailed;
}
