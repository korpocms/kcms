<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum CreateMemberRefused implements CreateMemberFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** The account is linked to another member. */
    case AccountLinked;

    /** No status has this ID. */
    case UnknownStatus;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
