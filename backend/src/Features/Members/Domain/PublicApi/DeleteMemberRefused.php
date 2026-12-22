<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum DeleteMemberRefused implements DeleteMemberFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** The member's account is active and no administrator, so it must keep its member (PRD 005). */
    case AccountNeedsMember;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
