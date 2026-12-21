<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

/**
 * Why a setup step was refused.
 */
enum InstallationProblem
{
    case WrongCode;
    case ClaimMissing;
    case ConnectionFailed;
    case WrongState;
    case AdministratorRejected;
    case PrivilegeMissing;
}
