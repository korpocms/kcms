<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum PositionsUnavailable implements PositionsFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
