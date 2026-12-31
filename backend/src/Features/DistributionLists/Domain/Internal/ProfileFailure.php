<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ProfileFailure implements Failure
{
    /** No member has this ID, or the caller may not see the member (ADR 039). */
    case UnknownMember;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The members or their positions could not be read. */
    case MembersUnavailable;
}
