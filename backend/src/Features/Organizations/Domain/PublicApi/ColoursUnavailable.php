<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

enum ColoursUnavailable implements ColoursFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
