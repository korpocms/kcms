<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteSemesterFailure implements Failure
{
    /** No semester has this ID. */
    case UnknownSemester;

    /** Positions are held in this semester. */
    case PositionsHeld;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
