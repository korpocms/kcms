<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum HasMemberFailure implements Failure
{
    /** The feature could not tell; it logged why. */
    case Unavailable;
}
