<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum IsHostUnavailable implements IsHostFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
