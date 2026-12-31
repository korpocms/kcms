<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

enum RefersToUnavailable implements RefersToFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
