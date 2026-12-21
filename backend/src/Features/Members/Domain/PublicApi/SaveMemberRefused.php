<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum SaveMemberRefused implements SaveMemberFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
