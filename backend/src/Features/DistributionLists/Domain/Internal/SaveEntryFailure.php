<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveEntryFailure implements Failure
{
    /** No member has this ID, or the caller may not see the member (ADR 039). */
    case UnknownMember;

    /** The member left or died, so they are on no Verteiler. */
    case FormerMember;

    /** No Verteiler has this ID. */
    case UnknownList;

    /** The member's rule is not "Von Hand". */
    case EntryNotAllowed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The members, their statuses, or the positions could not be read. */
    case MembersUnavailable;
}
