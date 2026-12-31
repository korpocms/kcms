<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

enum DeleteOrganizationUnavailable implements DeleteOrganizationFailure
{
    /** Whether other features refer to the organization is not known. */
    case ReferencesUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
