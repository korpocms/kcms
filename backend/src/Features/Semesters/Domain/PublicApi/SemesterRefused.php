<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum SemesterRefused implements SemesterFailure
{
    /** No semester has this ID. */
    case UnknownSemester;

    /** The feature that owns members could not read them. */
    case MembersUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
