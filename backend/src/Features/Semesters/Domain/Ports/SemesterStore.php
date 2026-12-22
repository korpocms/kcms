<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Ports;

use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;

interface SemesterStore
{
    /**
     * @return list<Semester> newest first
     */
    public function semesters(): array;

    public function semester(string $id): ?Semester;

    /**
     * Whether another semester than the excluded one shares a day with
     * the period.
     */
    public function overlaps(string $startsOn, string $endsOn, ?string $excludedId): bool;

    public function saveSemester(Semester $semester): void;

    public function deleteSemester(string $id): void;

    /**
     * @return list<Position> the active ones by sort order and display
     *                        name, then the archived ones by display name
     */
    public function positions(): array;

    public function position(string $id): ?Position;

    /**
     * The positions the member holds in the semester that includes the
     * day.
     *
     * @return list<Position> ordered by sort order and display name
     */
    public function positionsHeldOn(string $memberRef, string $day): array;

    public function savePosition(Position $position): void;

    /**
     * The sort order after the last position.
     */
    public function nextPositionSortOrder(): int;

    /**
     * Numbers the positions in the order of the IDs and moves every other
     * position behind them, keeping their order.
     *
     * @param list<string> $ids
     */
    public function reorderPositions(array $ids): void;

    public function deletePosition(string $id): void;

    /**
     * @return list<Assignment> ordered by position
     */
    public function assignments(string $semesterId): array;

    public function hasAssignments(?string $semesterId, ?string $positionId): bool;

    public function addAssignment(string $semesterId, Assignment $assignment): void;

    public function removeAssignment(string $semesterId, Assignment $assignment): void;

    /**
     * Stores whether the held assignment is discharged.
     */
    public function setDischarged(string $semesterId, Assignment $assignment): void;
}
