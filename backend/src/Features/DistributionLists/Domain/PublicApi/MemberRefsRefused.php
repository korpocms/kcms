<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

enum MemberRefsRefused implements MemberRefsFailure
{
    /** No Verteiler has this ID. */
    case UnknownList;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The members could not be read. */
    case MembersUnavailable;
}
