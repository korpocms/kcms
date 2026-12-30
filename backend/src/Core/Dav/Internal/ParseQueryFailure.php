<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseQueryFailure implements Failure
{
    /** The filter has a condition that KCMS does not check. */
    case Unsupported;

    /** The filter does not follow RFC 4791. */
    case Malformed;
}
