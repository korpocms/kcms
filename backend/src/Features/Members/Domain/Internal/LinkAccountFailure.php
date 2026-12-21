<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum LinkAccountFailure implements Failure
{
    case UnknownMember;

    case AccountLinked;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
