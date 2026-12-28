<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why it is not known whether an account is an administrator.
 */
enum AdministratorFailure implements Failure
{
    /** The feature that owns accounts could not tell; it logged why. */
    case Unavailable;
}
