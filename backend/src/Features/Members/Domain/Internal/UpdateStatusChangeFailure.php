<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum UpdateStatusChangeFailure implements Failure
{
    case UnknownMember;

    case UnknownStatus;

    case StatusChangeDateTaken;

    case UnknownStatusChange;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
