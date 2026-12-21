<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum StatusesUnavailable implements StatusesFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
