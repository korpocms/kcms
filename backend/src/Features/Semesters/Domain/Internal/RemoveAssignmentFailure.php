<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum RemoveAssignmentFailure implements Failure
{
    /** No semester has this ID. */
    case UnknownSemester;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
