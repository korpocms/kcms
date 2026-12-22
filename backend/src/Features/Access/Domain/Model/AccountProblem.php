<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * Why account data was rejected.
 */
enum AccountProblem
{
    case InvalidEmail;
    case InvalidDisplayName;
    case PasswordTooShort;
    case PasswordTooLong;
    case UsersExist;
    case LastAdministrator;
    case OwnAdministration;
    case UnknownUser;
    case EmailTaken;
}
