<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum DeleteSemesterRefused implements DeleteSemesterFailure
{
    /** No semester has this ID. */
    case UnknownSemester;

    /** Positions are held in this semester. */
    case PositionsHeld;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
