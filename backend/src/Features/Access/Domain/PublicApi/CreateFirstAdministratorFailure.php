<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum CreateFirstAdministratorFailure implements Failure
{
    case UsersExist;
    case InvalidEmail;

    /** The display name is empty or longer than 100 characters. */
    case InvalidDisplayName;

    case PasswordTooShort;
    case PasswordTooLong;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
