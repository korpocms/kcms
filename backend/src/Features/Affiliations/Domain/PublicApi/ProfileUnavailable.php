<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

enum ProfileUnavailable implements ProfileFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The feature that owns members could not read them. */
    case MembersUnavailable;

    /** The feature that owns the organizations could not read them. */
    case OrganizationsUnavailable;
}
