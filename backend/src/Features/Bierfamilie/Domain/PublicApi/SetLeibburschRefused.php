<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\PublicApi;

enum SetLeibburschRefused implements SetLeibburschFailure
{
    /** The member or the Leibbursch is not a member, or one the caller may not see (ADR 039). */
    case UnknownMember;

    /** The member would be their own Leibbursch. */
    case SelfAsLeibbursch;

    /** A Leibbursch is given without the day the link began. */
    case MissingSince;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The feature that owns members could not read them. */
    case MembersUnavailable;
}
