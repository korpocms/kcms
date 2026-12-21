<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * Why a database test failed.
 */
enum DatabaseTestProblem
{
    case ConnectionFailed;
    case PrivilegeMissing;
}
