<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

enum LinkMemberRefused implements LinkMemberFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** The member has an account already. */
    case MemberHasAccount;

    /** No account has this ID. */
    case UnknownAccount;

    /** The account is linked to another member. */
    case AccountLinked;

    /** The feature that owns members failed. */
    case Failed;
}
