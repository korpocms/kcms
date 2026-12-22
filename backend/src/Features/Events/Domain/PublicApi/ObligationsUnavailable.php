<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

enum ObligationsUnavailable implements ObligationsFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
