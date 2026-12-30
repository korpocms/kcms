<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

enum SaveOrganizationUnavailable implements SaveOrganizationFailure
{
    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
