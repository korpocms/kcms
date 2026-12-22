<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum RemoveStatusChangeFailure implements Failure
{
    case UnknownMember;

    /** A member keeps at least one status change. */
    case LastStatusChange;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
