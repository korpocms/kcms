<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum RemoveStatusChangeRefused implements RemoveStatusChangeFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** It is the member's only status change; a member keeps at least one. */
    case LastStatusChange;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
