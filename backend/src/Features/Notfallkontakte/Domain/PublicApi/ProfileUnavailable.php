<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\PublicApi;

enum ProfileUnavailable implements ProfileFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
