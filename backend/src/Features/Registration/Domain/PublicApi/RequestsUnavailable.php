<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

enum RequestsUnavailable implements RequestsFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
