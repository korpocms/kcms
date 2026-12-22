<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a string is no request target.
 */
enum ParseTargetUrlFailure implements Failure
{
    /** Not an absolute http or https URL, with credentials, or with control characters or spaces. */
    case Invalid;
}
