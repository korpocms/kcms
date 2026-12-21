<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

/**
 * Why a registration request, or a decision on one, was refused.
 */
enum RegistrationProblem
{
    case InvalidData;
    case UnknownRequest;
    case EmailTaken;
    case CreationRefused;
    case MemberHasAccount;
}
