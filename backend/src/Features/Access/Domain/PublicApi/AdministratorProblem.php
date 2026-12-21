<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * Why the first administrator could not be created.
 */
enum AdministratorProblem
{
    case UsersExist;
    case InvalidEmail;
    case InvalidDisplayName;
    case PasswordTooShort;
    case PasswordTooLong;
}
