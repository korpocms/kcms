<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveSemesterFailure implements Failure
{
    /** No semester has this ID. */
    case UnknownSemester;

    /** The semester ends before it starts. */
    case EndsBeforeStart;

    /** The semester overlaps another semester. */
    case OverlapsAnotherSemester;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
