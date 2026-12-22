<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum PositionsOfMemberUnavailable implements PositionsOfMemberFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
