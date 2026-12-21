<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * Why a setup step was refused.
 */
enum SetupProblem
{
    case WrongCode;
    case ClaimMissing;
    case ConnectionFailed;
    case WrongState;
    case AdministratorRejected;
    case PrivilegeMissing;
}
