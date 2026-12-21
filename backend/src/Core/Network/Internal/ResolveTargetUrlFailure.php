<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a redirect location gives no request target.
 */
enum ResolveTargetUrlFailure implements Failure
{
    /** Neither an absolute path nor an absolute http or https URL without credentials. */
    case Invalid;
}
