<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * Why a change of semesters or positions was refused.
 */
enum SemestersRejection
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
