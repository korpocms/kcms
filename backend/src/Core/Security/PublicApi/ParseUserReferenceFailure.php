<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a value is no user reference.
 */
enum ParseUserReferenceFailure implements Failure
{
    /** Empty, longer than 64 characters, or with characters other than letters, digits, ".", "_", and "-". */
    case Malformed;
}
