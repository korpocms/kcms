<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum LinkAccountRefused implements LinkAccountFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** No account has this ID. */
    case UnknownAccount;

    /** The account is linked to another member. */
    case AccountLinked;

    /** The feature that owns accounts could not read them. */
    case AccountsUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
