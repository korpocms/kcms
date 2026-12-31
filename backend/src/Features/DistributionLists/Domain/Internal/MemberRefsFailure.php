<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum MemberRefsFailure implements Failure
{
    /** No Verteiler has this ID. */
    case UnknownList;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The members could not be read. */
    case MembersUnavailable;
}
