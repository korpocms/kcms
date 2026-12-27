<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * Something a member's own profile data lacks or should confirm.
 */
enum ProfileTaskKind
{
    case AddressMissing;
    case PhotoMissing;
    case ContactMissing;
    case ConfirmAddress;
    case ConfirmEmail;
}
