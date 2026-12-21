<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum CreateFirstAdministratorFailure implements Failure
{
    case UsersExist;
    case InvalidEmail;

    /** The display name is empty or longer than 100 characters. */
    case InvalidDisplayName;

    case PasswordTooShort;
    case PasswordTooLong;

    /** No database is configured, or the database or the system's randomness failed. */
    case Unavailable;
}
