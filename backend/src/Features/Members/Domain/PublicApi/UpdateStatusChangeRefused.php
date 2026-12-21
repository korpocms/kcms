<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum UpdateStatusChangeRefused implements UpdateStatusChangeFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** No status has this ID. */
    case UnknownStatus;

    /** The member has another status change on this date. */
    case StatusChangeDateTaken;

    /** The member has no status change with this ID. */
    case UnknownStatusChange;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
