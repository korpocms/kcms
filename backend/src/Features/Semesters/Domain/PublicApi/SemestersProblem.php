<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * Why a change of semesters or positions was refused.
 */
enum SemestersProblem
{
    case UnknownSemester;
    case UnknownPosition;
    case UnknownMember;
    case InvalidPeriod;
    case InUse;
    case NotACharge;
    case OwnCharge;
    case AbbreviationMissing;
    case Archived;
}
