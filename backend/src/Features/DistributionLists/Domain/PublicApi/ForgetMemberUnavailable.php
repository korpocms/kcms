<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

enum ForgetMemberUnavailable implements ForgetMemberFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
