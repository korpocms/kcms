<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum MemberNamesUnavailable implements MemberNamesFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
