<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum PrincipalFailure implements Failure
{
    /** The stored user ID is no valid user reference. */
    case CorruptUserId;
}
