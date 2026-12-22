<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

enum CreateRefused implements CreateFailure
{
    /** No pending request has this ID. */
    case UnknownRequest;

    /** The feature that owns accounts refused the e-mail address or the display name. */
    case InvalidAccountData;

    /** An account with this e-mail address exists already. */
    case EmailTaken;

    /** No member has this ID. */
    case UnknownMember;

    /** A new member needs a status and the day it takes effect. */
    case StatusRequired;

    /** No status has this ID. */
    case UnknownStatus;

    /** The member has an account already. */
    case MemberHasAccount;

    /** No account has this ID. */
    case UnknownAccount;

    /** The account is linked to another member. */
    case AccountLinked;

    /** The feature that owns accounts failed. */
    case AccountsUnavailable;

    /** The feature that owns members failed. */
    case MembersUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
