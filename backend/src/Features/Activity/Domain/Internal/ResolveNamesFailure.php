<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ResolveNamesFailure implements Failure
{
    /** The names of the users could not be read. */
    case NamesUnavailable;
}
