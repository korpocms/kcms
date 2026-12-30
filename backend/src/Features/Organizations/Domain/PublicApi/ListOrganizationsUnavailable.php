<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

enum ListOrganizationsUnavailable implements ListOrganizationsFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
