<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\PublicApi;

enum TasksUnavailable implements TasksFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
