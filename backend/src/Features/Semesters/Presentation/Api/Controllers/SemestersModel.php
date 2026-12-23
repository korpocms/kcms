<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentView;
use Kcms\Features\Semesters\Domain\PublicApi\PositionView;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterDetails;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterView;
use Kcms\Features\Semesters\Domain\PublicApi\SortDirection;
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

    /**
     * The direction of a search's sort; the spec allows only asc and desc.
     */
    public static function direction(string $direction): SortDirection
    {
        return 'asc' === $direction ? SortDirection::Ascending : SortDirection::Descending;
    }

    /**
     * Highlight ranges as the API lists them.
     *
     * @param list<array{int, int}> $ranges
     *
     * @return list<list<int>>
     */
    public static function highlights(array $ranges): array
    {
        return array_map(static fn (array $range): array => [$range[0], $range[1]], $ranges);
    }

    public static function unknownSemester(): Problem
    {
        return Problem::businessError(SemestersErrorCode::UnknownSemester->value, 'No semester has this ID.');
    }

    public static function notHeld(): Problem
    {
        return Problem::businessError(SemestersErrorCode::UnknownMember->value, 'The member does not hold this position in the semester.');
    }

    public static function notACharge(): Problem
    {
        return Problem::businessError(SemestersErrorCode::NotACharge->value, 'Only a Charge is discharged.');
    }

    public static function ownCharge(): Problem
    {
        return Problem::businessError(SemestersErrorCode::OwnCharge->value, 'Nobody discharges their own Charge.');
    }

    public static function abbreviationMissing(): Problem
    {
        return Problem::businessError(SemestersErrorCode::AbbreviationMissing->value, 'A Charge needs a Kürzel.');
    }

    public static function unknownPosition(): Problem
    {
        return Problem::businessError(SemestersErrorCode::UnknownPosition->value, 'No position has this ID.');
    }

    public static function unknownMember(): Problem
    {
        return Problem::businessError(SemestersErrorCode::UnknownMember->value, 'No member has this ID.');
    }

    public static function startDateTaken(): Problem
    {
        return Problem::businessError(SemestersErrorCode::StartDateTaken->value, 'Another semester starts on this day.');
    }

    public static function positionsHeldInSemester(): Problem
    {
        return Problem::businessError(SemestersErrorCode::InUse->value, 'Positions are held in this semester.');
    }

    public static function archivedNotChanged(): Problem
    {
        return Problem::businessError(SemestersErrorCode::Archived->value, 'An archived position is no longer changed.');
    }

    public static function archivedNotAssigned(): Problem
    {
        return Problem::businessError(SemestersErrorCode::Archived->value, 'An archived position is no longer assigned.');
    }

    public static function positionHeld(): Problem
    {
        return Problem::businessError(SemestersErrorCode::InUse->value, 'This position is held in a semester.');
    }
}
