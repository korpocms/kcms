<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum MemberFailure implements Failure
{
    /** No member has this ID, or the caller may not see the member (ADR 039). */
    case UnknownMember;

    /** The member left or died, so they are on no Verteiler. */
    case Former;

    /** The caller may not read the member's Verteiler; the facade should have checked it. */
    case Denied;

    /** The owning feature could not read the member; the error is logged. */
    case Failed;
}
