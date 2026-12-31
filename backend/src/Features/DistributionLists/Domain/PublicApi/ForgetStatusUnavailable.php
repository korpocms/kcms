<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

enum ForgetStatusUnavailable implements ForgetStatusFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
