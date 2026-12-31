<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum DeleteDateUnavailable implements DeleteDateFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
