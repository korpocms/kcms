<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum DischargeRefused implements DischargeFailure
{
    /** No semester has this ID. */
    case UnknownSemester;

    /** The member does not hold the position in the semester. */
    case NotHeld;

    /** No position has this ID. */
    case UnknownPosition;

    /** The position is an Amt, and only a Charge is discharged. */
    case NotACharge;

    /** The Charge is the caller's own. */
    case OwnCharge;

    /** The feature that owns members could not read them. */
    case MembersUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
