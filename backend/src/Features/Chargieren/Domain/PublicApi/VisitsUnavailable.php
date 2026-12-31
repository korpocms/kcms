<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum VisitsUnavailable implements VisitsFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
