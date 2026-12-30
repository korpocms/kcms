<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

enum DeleteColourUnavailable implements DeleteColourFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
