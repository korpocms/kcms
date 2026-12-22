<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum AddAssignmentRefused implements AddAssignmentFailure
{
    /** No semester has this ID. */
    case UnknownSemester;

    /** No position has this ID. */
    case UnknownPosition;

    /** The position is archived and no longer assigned. */
    case Archived;

    /** No member has this ID. */
    case UnknownMember;

    /** The feature that owns members could not read them. */
    case MembersUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
