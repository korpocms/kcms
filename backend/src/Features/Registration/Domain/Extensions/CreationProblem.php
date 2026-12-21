<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

/**
 * Why the account or the member of a request was refused.
 */
enum CreationProblem
{
    case Refused;
    case EmailTaken;
    case MemberHasAccount;
}
