<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

enum SaveUnavailable implements SaveFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The feature that owns members could not read them. */
    case MembersUnavailable;

    /** The feature that owns the organizations could not read them. */
    case OrganizationsUnavailable;

    /** The system could not provide random bytes for the ID. */
    case RandomnessFailed;
}
