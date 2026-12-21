<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseSemanticVersionFailure implements Failure
{
    /** The text is not a SemVer 2.0 version. */
    case Malformed;
}
