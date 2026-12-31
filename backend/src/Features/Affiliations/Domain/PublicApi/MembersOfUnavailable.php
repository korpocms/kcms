<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

enum MembersOfUnavailable implements MembersOfFailure
{
    /** The feature that owns members could not read them. */
    case MembersUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
