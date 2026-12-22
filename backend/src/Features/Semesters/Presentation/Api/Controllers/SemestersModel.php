<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\HttpProblem;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentView;
use Kcms\Features\Semesters\Domain\PublicApi\PositionView;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterDetails;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFailed;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersProblem;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterView;
use Kcms\Features\Semesters\Presentation\Api\Models\Assignment;
use Kcms\Features\Semesters\Presentation\Api\Models\Position;
use Kcms\Features\Semesters\Presentation\Api\Models\Semester;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterDetails as SemesterDetailsModel;
use Kcms\Features\Semesters\Presentation\Api\Models\SemestersErrorCode;

/**
 * Maps semesters, positions, and refused changes to the API (ADR 032).
 */
final class SemestersModel
{
    private function __construct() {}

    public static function semester(SemesterView $semester): Semester
    {
        return new Semester($semester->id, $semester->displayName, $semester->startsOn, $semester->endsOn);
    }

    public static function details(SemesterDetails $details): SemesterDetailsModel
    {
        return new SemesterDetailsModel(
            self::semester($details->semester),
            array_map(static fn (AssignmentView $assignment): Assignment => new Assignment($assignment->positionId, $assignment->memberId, $assignment->memberName, $assignment->isDischarged, $assignment->canDischarge), $details->assignments),
        );
    }

    public static function position(PositionView $position): Position
    {
        return new Position($position->id, $position->displayName, $position->sortOrder, $position->abbreviation, $position->isCharge, $position->isArchived);
    }

    public static function problem(SemestersFailed $failed): HttpProblem
    {
        $code = match ($failed->problem) {
            SemestersProblem::UnknownSemester => SemestersErrorCode::UnknownSemester,
            SemestersProblem::UnknownPosition => SemestersErrorCode::UnknownPosition,
            SemestersProblem::UnknownMember => SemestersErrorCode::UnknownMember,
            SemestersProblem::InvalidPeriod => SemestersErrorCode::InvalidPeriod,
            SemestersProblem::InUse => SemestersErrorCode::InUse,
            SemestersProblem::NotACharge => SemestersErrorCode::NotACharge,
            SemestersProblem::OwnCharge => SemestersErrorCode::OwnCharge,
            SemestersProblem::AbbreviationMissing => SemestersErrorCode::AbbreviationMissing,
            SemestersProblem::Archived => SemestersErrorCode::Archived,
        };

        return new HttpProblem(Problem::businessError($code->value, $failed->getMessage()), $failed);
    }
}
