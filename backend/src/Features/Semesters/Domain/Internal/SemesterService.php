<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Features\Semesters\Domain\Extensions\DirectoryMember;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;
use Kcms\Features\Semesters\Domain\Model\SemestersRejected;
use Kcms\Features\Semesters\Domain\Model\SemestersRejection;
use Kcms\Features\Semesters\Domain\Ports\SemesterStore;

/**
 * Semesters, positions, and who holds which position (PRD 005).
 */
final readonly class SemesterService
{
    public function __construct(
        private SemesterStore $store,
        private MemberDirectory $members,
    ) {}

    /**
     * @return list<Semester>
     */
    public function semesters(): array
    {
        return $this->store->semesters();
    }

    /**
     * @throws SemestersRejected if the semester does not exist
     */
    public function semester(string $id): Semester
    {
        return $this->store->semester($id) ?? throw new SemestersRejected(SemestersRejection::UnknownSemester, 'No semester has this ID.');
    }

    /**
     * @return list<Assignment>
     */
    public function assignments(string $semesterId): array
    {
        return $this->store->assignments($semesterId);
    }

    /**
     * @throws SemestersRejected if a semester to change does not exist, or the period is invalid
     */
    public function saveSemester(?string $id, string $displayName, string $startsOn, string $endsOn): Semester
    {
        if (null !== $id) {
            $this->semester($id);
        }
        if ($endsOn < $startsOn) {
            throw new SemestersRejected(SemestersRejection::InvalidPeriod, 'The semester ends before it starts.');
        }
        if ($this->store->overlaps($startsOn, $endsOn, $id)) {
            throw new SemestersRejected(SemestersRejection::InvalidPeriod, 'The semester overlaps another semester.');
        }
        $semester = new Semester($id ?? Uuid::generate(), trim($displayName), $startsOn, $endsOn);
        $this->store->saveSemester($semester);

        return $semester;
    }

    /**
     * @throws SemestersRejected if the semester does not exist or positions are held in it
     */
    public function deleteSemester(string $id): void
    {
        $this->semester($id);
        if ($this->store->hasAssignments($id, null)) {
            throw new SemestersRejected(SemestersRejection::InUse, 'Positions are held in this semester.');
        }
        $this->store->deleteSemester($id);
    }

    /**
     * @return list<Position>
     */
    public function positions(): array
    {
        return $this->store->positions();
    }

    /**
     * @return list<Position>
     */
    public function positionsHeldOn(string $memberRef, string $day): array
    {
        return $this->store->positionsHeldOn($memberRef, $day);
    }

    /**
     * @throws SemestersRejected if a position to change does not exist or is archived, or a Charge has no Kürzel
     */
    public function savePosition(?string $id, string $displayName, ?string $abbreviation, bool $isCharge): Position
    {
        // Only a Charge carries a Kürzel; an Amt drops any it had.
        $abbreviation = $isCharge ? trim($abbreviation ?? '') : '';
        if ($isCharge && '' === $abbreviation) {
            throw new SemestersRejected(SemestersRejection::AbbreviationMissing, 'A Charge needs a Kürzel.');
        }
        $existing = null === $id ? null : $this->position($id);
        if (true === $existing?->isArchived) {
            throw new SemestersRejected(SemestersRejection::Archived, 'An archived position is no longer changed.');
        }
        $sortOrder = $existing->sortOrder ?? $this->store->nextPositionSortOrder();
        $position = new Position($id ?? Uuid::generate(), trim($displayName), $sortOrder, '' === $abbreviation ? null : $abbreviation, $isCharge);
        $this->store->savePosition($position);

        return $position;
    }

    /**
     * Puts the positions in the order of the IDs; others follow.
     *
     * @param list<string> $ids
     */
    public function reorderPositions(array $ids): void
    {
        $this->store->reorderPositions($ids);
    }

    public function isArchived(string $positionId): bool
    {
        return $this->store->position($positionId)->isArchived ?? false;
    }

    /**
     * Archives the position or brings it back; a position brought back
     * goes to the end of the order.
     *
     * @throws SemestersRejected if the position does not exist
     */
    public function archivePosition(string $id, bool $archived): Position
    {
        $position = $this->position($id);
        if ($position->isArchived === $archived) {
            return $position;
        }
        $sortOrder = $archived ? $position->sortOrder : $this->store->nextPositionSortOrder();
        $changed = new Position($position->id, $position->displayName, $sortOrder, $position->abbreviation, $position->isCharge, $archived);
        $this->store->savePosition($changed);

        return $changed;
    }

    /**
     * @throws SemestersRejected if the position does not exist or is held in a semester
     */
    public function deletePosition(string $id): void
    {
        $this->position($id);
        if ($this->store->hasAssignments(null, $id)) {
            throw new SemestersRejected(SemestersRejection::InUse, 'This position is held in a semester.');
        }
        $this->store->deletePosition($id);
    }

    /**
     * @throws SemestersRejected if the semester, the position, or the member does not exist, or the position is archived
     */
    public function addAssignment(string $semesterId, string $positionId, string $memberId): void
    {
        $this->semester($semesterId);
        if ($this->position($positionId)->isArchived) {
            throw new SemestersRejected(SemestersRejection::Archived, 'An archived position is no longer assigned.');
        }
        if (!array_key_exists($memberId, $this->memberNames())) {
            throw new SemestersRejected(SemestersRejection::UnknownMember, 'No member has this ID.');
        }
        $this->store->addAssignment($semesterId, new Assignment($positionId, $memberId));
    }

    /**
     * @throws SemestersRejected if the semester does not exist
     */
    /**
     * @throws SemestersRejected if the semester does not exist, the member does not hold the position in it, the position is no Charge, or the Charge is the caller's own
     */
    public function discharge(string $semesterId, string $positionId, string $memberId, bool $discharged, bool $own): void
    {
        $this->semester($semesterId);
        $assignment = new Assignment($positionId, $memberId, $discharged);
        if (!in_array($assignment->positionId.' '.$assignment->memberId, array_map(
            static fn (Assignment $held): string => $held->positionId.' '.$held->memberId,
            $this->store->assignments($semesterId),
        ), true)) {
            throw new SemestersRejected(SemestersRejection::UnknownMember, 'The member does not hold this position in the semester.');
        }
        if (!$this->position($positionId)->isCharge) {
            throw new SemestersRejected(SemestersRejection::NotACharge, 'Only a Charge is discharged.');
        }
        if ($own) {
            throw new SemestersRejected(SemestersRejection::OwnCharge, 'Nobody discharges their own Charge.');
        }
        $this->store->setDischarged($semesterId, $assignment);
    }

    public function removeAssignment(string $semesterId, string $positionId, string $memberId): void
    {
        $this->semester($semesterId);
        $this->store->removeAssignment($semesterId, new Assignment($positionId, $memberId));
    }

    /**
     * @return list<DirectoryMember>
     */
    public function members(): array
    {
        return $this->members->members();
    }

    /**
     * @return array<string, string> display names by member ID
     */
    public function memberNames(): array
    {
        $names = [];
        foreach ($this->members->members() as $member) {
            $names[$member->id] = $member->name;
        }

        return $names;
    }

    private function position(string $id): Position
    {
        return $this->store->position($id) ?? throw new SemestersRejected(SemestersRejection::UnknownPosition, 'No position has this ID.');
    }
}
