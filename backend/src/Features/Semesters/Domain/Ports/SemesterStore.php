<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Ports;

use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;

interface SemesterStore
{
    /**
     * @return list<Semester>|SemestersFailure newest first
     */
    #[\NoDiscard]
    public function semesters(): array|SemestersFailure;

    #[\NoDiscard]
    public function findSemester(string $id): FindSemesterFailure|Semester;

    /**
     * Whether another semester than the excluded one shares a day with
     * the period.
     */
    #[\NoDiscard]
    public function overlaps(string $startsOn, string $endsOn, ?string $excludedId): bool|OverlapsFailure;

    #[\NoDiscard]
    public function saveSemester(Semester $semester): ?SaveSemesterFailure;

    #[\NoDiscard]
    public function deleteSemester(string $id): ?DeleteSemesterFailure;

    /**
     * @return list<Position>|PositionsFailure the active ones by sort order
     *                                         and display name, then the
     *                                         archived ones by display name
     */
    #[\NoDiscard]
    public function positions(): array|PositionsFailure;

    #[\NoDiscard]
    public function findPosition(string $id): FindPositionFailure|Position;

    /**
     * The positions the member holds in the semester that includes the
     * day.
     *
     * @return list<Position>|PositionsHeldOnFailure ordered by sort order and display name
     */
    #[\NoDiscard]
    public function positionsHeldOn(string $memberRef, string $day): array|PositionsHeldOnFailure;

    /**
     * Every position the member held in any semester, with whether the
     * assignment is discharged.
     *
     * @return list<array{Semester, Position, bool}>|PositionsOfMemberFailure ordered by the semester's start, then by sort order and display name
     */
    #[\NoDiscard]
    public function positionsOfMember(string $memberRef): array|PositionsOfMemberFailure;

    #[\NoDiscard]
    public function savePosition(Position $position): ?SavePositionFailure;

    /**
     * The sort order after the last position.
     */
    #[\NoDiscard]
    public function nextPositionSortOrder(): int|NextPositionSortOrderFailure;

    /**
     * Numbers the positions in the order of the IDs and moves every other
     * position behind them, keeping their order.
     *
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function reorderPositions(array $ids): ?ReorderPositionsFailure;

    #[\NoDiscard]
    public function deletePosition(string $id): ?DeletePositionFailure;

    /**
     * @return AssignmentsFailure|list<Assignment> ordered by position
     */
    #[\NoDiscard]
    public function assignments(string $semesterId): array|AssignmentsFailure;

    #[\NoDiscard]
    public function hasAssignments(?string $semesterId, ?string $positionId): bool|HasAssignmentsFailure;

    #[\NoDiscard]
    public function addAssignment(string $semesterId, Assignment $assignment): ?AddAssignmentFailure;

    #[\NoDiscard]
    public function removeAssignment(string $semesterId, Assignment $assignment): ?RemoveAssignmentFailure;

    /**
     * Stores whether the held assignment is discharged.
     */
    #[\NoDiscard]
    public function setDischarged(string $semesterId, Assignment $assignment): ?SetDischargedFailure;
}
