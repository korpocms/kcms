<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Features\Semesters\Domain\Extensions\DirectoryMember;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\Extensions\MembersDenied;
use Kcms\Features\Semesters\Domain\Extensions\MembersFailure;
use Kcms\Features\Semesters\Domain\Extensions\MembersUnavailable;
use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\HandoverPeriod;
use Kcms\Features\Semesters\Domain\Model\ParseHandoverPeriodFailure;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;
use Kcms\Features\Semesters\Domain\Ports\AddAssignmentFailure as StoreAddAssignmentFailure;
use Kcms\Features\Semesters\Domain\Ports\AssignmentsFailure as StoreAssignmentsFailure;
use Kcms\Features\Semesters\Domain\Ports\DeletePositionFailure as StoreDeletePositionFailure;
use Kcms\Features\Semesters\Domain\Ports\DeleteSemesterFailure as StoreDeleteSemesterFailure;
use Kcms\Features\Semesters\Domain\Ports\FindPositionFailure;
use Kcms\Features\Semesters\Domain\Ports\FindSemesterFailure;
use Kcms\Features\Semesters\Domain\Ports\HandoverDaysFailure;
use Kcms\Features\Semesters\Domain\Ports\HasAssignmentsFailure;
use Kcms\Features\Semesters\Domain\Ports\HasSemesterStartingOnFailure;
use Kcms\Features\Semesters\Domain\Ports\NextPositionSortOrderFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionHoldersBetweenFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionsFailure as StorePositionsFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionsHeldBetweenFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionsOfMemberFailure as StorePositionsOfMemberFailure;
use Kcms\Features\Semesters\Domain\Ports\RemoveAssignmentFailure as StoreRemoveAssignmentFailure;
use Kcms\Features\Semesters\Domain\Ports\ReorderPositionsFailure as StoreReorderPositionsFailure;
use Kcms\Features\Semesters\Domain\Ports\SaveHandoverDaysFailure;
use Kcms\Features\Semesters\Domain\Ports\SavePositionFailure as StoreSavePositionFailure;
use Kcms\Features\Semesters\Domain\Ports\SaveSemesterFailure as StoreSaveSemesterFailure;
use Kcms\Features\Semesters\Domain\Ports\SemestersFailure as StoreSemestersFailure;
use Kcms\Features\Semesters\Domain\Ports\SemesterStore;
use Kcms\Features\Semesters\Domain\Ports\SetDischargedFailure as StoreSetDischargedFailure;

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
     * @return list<Semester>|SemestersFailure
     */
    #[\NoDiscard]
    public function semesters(): array|SemestersFailure
    {
        $semesters = $this->store->semesters();

        return $semesters instanceof StoreSemestersFailure ? SemestersFailure::DatabaseFailed : $semesters;
    }

    #[\NoDiscard]
    public function semester(string $id): Semester|SemesterFailure
    {
        $semester = $this->store->findSemester($id);
        if ($semester instanceof FindSemesterFailure) {
            return match ($semester) {
                FindSemesterFailure::NotFound => SemesterFailure::UnknownSemester,
                FindSemesterFailure::DatabaseFailed => SemesterFailure::DatabaseFailed,
            };
        }

        return $semester;
    }

    /**
     * @return AssignmentsFailure|list<Assignment>
     */
    #[\NoDiscard]
    public function assignments(string $semesterId): array|AssignmentsFailure
    {
        $assignments = $this->store->assignments($semesterId);

        return $assignments instanceof StoreAssignmentsFailure ? AssignmentsFailure::DatabaseFailed : $assignments;
    }

    /**
     * Saves the semester's name and start. It lasts until the next
     * semester starts, so no two semesters start on the same day.
     */
    #[\NoDiscard]
    public function saveSemester(?string $id, string $displayName, string $startsOn): SaveSemesterFailure|Semester
    {
        if (null !== $id) {
            $existing = $this->semester($id);
            if ($existing instanceof SemesterFailure) {
                return match ($existing) {
                    SemesterFailure::UnknownSemester => SaveSemesterFailure::UnknownSemester,
                    SemesterFailure::DatabaseFailed => SaveSemesterFailure::DatabaseFailed,
                };
            }
        }
        $taken = $this->store->hasSemesterStartingOn($startsOn, $id);
        if ($taken instanceof HasSemesterStartingOnFailure) {
            return SaveSemesterFailure::DatabaseFailed;
        }
        if ($taken) {
            return SaveSemesterFailure::StartDateTaken;
        }
        $id ??= Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return SaveSemesterFailure::RandomnessFailed;
        }
        if ($this->store->saveSemester(new Semester($id, trim($displayName), $startsOn)) instanceof StoreSaveSemesterFailure) {
            return SaveSemesterFailure::DatabaseFailed;
        }

        // Read back for the end, which the next semester's start decides.
        $saved = $this->semester($id);
        if ($saved instanceof SemesterFailure) {
            return match ($saved) {
                SemesterFailure::UnknownSemester => SaveSemesterFailure::UnknownSemester,
                SemesterFailure::DatabaseFailed => SaveSemesterFailure::DatabaseFailed,
            };
        }

        return $saved;
    }

    #[\NoDiscard]
    public function deleteSemester(string $id): ?DeleteSemesterFailure
    {
        $semester = $this->semester($id);
        if ($semester instanceof SemesterFailure) {
            return match ($semester) {
                SemesterFailure::UnknownSemester => DeleteSemesterFailure::UnknownSemester,
                SemesterFailure::DatabaseFailed => DeleteSemesterFailure::DatabaseFailed,
            };
        }
        $held = $this->store->hasAssignments($id, null);
        if ($held instanceof HasAssignmentsFailure) {
            return DeleteSemesterFailure::DatabaseFailed;
        }
        if ($held) {
            return DeleteSemesterFailure::PositionsHeld;
        }

        return $this->store->deleteSemester($id) instanceof StoreDeleteSemesterFailure ? DeleteSemesterFailure::DatabaseFailed : null;
    }

    /**
     * @return list<Position>|PositionsFailure
     */
    #[\NoDiscard]
    public function positions(): array|PositionsFailure
    {
        $positions = $this->store->positions();

        return $positions instanceof StorePositionsFailure ? PositionsFailure::DatabaseFailed : $positions;
    }

    /**
     * The positions whose permissions the member has on the day. A
     * position held in a semester grants them within the semester's soft
     * boundaries: from its start minus the handover period until the next
     * start plus the handover period. The newest semester has no soft end.
     *
     * @param string $day in the form YYYY-MM-DD
     *
     * @return list<Position>|PositionsHeldOnFailure
     */
    #[\NoDiscard]
    public function positionsHeldOn(string $memberRef, string $day): array|PositionsHeldOnFailure
    {
        $handover = $this->store->handoverDays();
        if ($handover instanceof HandoverDaysFailure) {
            return PositionsHeldOnFailure::DatabaseFailed;
        }
        [$firstDay, $lastDay] = $handover->around($day);
        $positions = $this->store->positionsHeldBetween($memberRef, $firstDay, $lastDay);

        return $positions instanceof PositionsHeldBetweenFailure ? PositionsHeldOnFailure::DatabaseFailed : $positions;
    }

    /**
     * The IDs of the positions every member has on the day, by the same
     * rule as positionsHeldOn(). Members without a position are left out.
     *
     * @param string $day in the form YYYY-MM-DD
     *
     * @return array<string, list<string>>|PositionHoldersOnFailure
     */
    #[\NoDiscard]
    public function positionHoldersOn(string $day): array|PositionHoldersOnFailure
    {
        $handover = $this->store->handoverDays();
        if ($handover instanceof HandoverDaysFailure) {
            return PositionHoldersOnFailure::DatabaseFailed;
        }
        [$firstDay, $lastDay] = $handover->around($day);
        $holders = $this->store->positionHoldersBetween($firstDay, $lastDay);

        return $holders instanceof PositionHoldersBetweenFailure ? PositionHoldersOnFailure::DatabaseFailed : $holders;
    }

    /**
     * The handover period in days.
     */
    #[\NoDiscard]
    public function handoverDays(): int|SettingsFailure
    {
        $handover = $this->store->handoverDays();

        return $handover instanceof HandoverDaysFailure ? SettingsFailure::DatabaseFailed : $handover->days;
    }

    /**
     * Saves the handover period, between 0 and 90 days.
     */
    #[\NoDiscard]
    public function saveHandoverDays(int $days): ?SaveSettingsFailure
    {
        $handover = HandoverPeriod::parse($days);
        if ($handover instanceof ParseHandoverPeriodFailure) {
            return SaveSettingsFailure::HandoverDaysOutOfRange;
        }

        return $this->store->saveHandoverDays($handover) instanceof SaveHandoverDaysFailure ? SaveSettingsFailure::DatabaseFailed : null;
    }

    /**
     * @return list<array{Semester, Position, ?bool}>|PositionsOfMemberFailure
     */
    #[\NoDiscard]
    public function positionsOfMember(string $memberRef): array|PositionsOfMemberFailure
    {
        $positions = $this->store->positionsOfMember($memberRef);

        return $positions instanceof StorePositionsOfMemberFailure ? PositionsOfMemberFailure::DatabaseFailed : $positions;
    }

    /**
     * Only a Charge carries a Kürzel; an Amt drops any it had. An archived
     * position is not changed.
     */
    #[\NoDiscard]
    public function savePosition(?string $id, string $displayName, ?string $abbreviation, bool $isCharge): Position|SavePositionFailure
    {
        $abbreviation = $isCharge ? trim($abbreviation ?? '') : '';
        if ($isCharge && '' === $abbreviation) {
            return SavePositionFailure::AbbreviationMissing;
        }
        if (null === $id) {
            $sortOrder = $this->store->nextPositionSortOrder();
            if ($sortOrder instanceof NextPositionSortOrderFailure) {
                return SavePositionFailure::DatabaseFailed;
            }
            $id = Uuid::generate();
            if ($id instanceof GenerateUuidFailure) {
                return SavePositionFailure::RandomnessFailed;
            }
        } else {
            $existing = $this->store->findPosition($id);
            if ($existing instanceof FindPositionFailure) {
                return match ($existing) {
                    FindPositionFailure::NotFound => SavePositionFailure::UnknownPosition,
                    FindPositionFailure::DatabaseFailed => SavePositionFailure::DatabaseFailed,
                };
            }
            if ($existing->isArchived) {
                return SavePositionFailure::Archived;
            }
            $sortOrder = $existing->sortOrder;
        }
        $position = new Position($id, trim($displayName), $sortOrder, '' === $abbreviation ? null : $abbreviation, $isCharge);

        return $this->store->savePosition($position) instanceof StoreSavePositionFailure ? SavePositionFailure::DatabaseFailed : $position;
    }

    /**
     * Puts the positions in the order of the IDs; others follow.
     *
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function reorderPositions(array $ids): ?ReorderPositionsFailure
    {
        return $this->store->reorderPositions($ids) instanceof StoreReorderPositionsFailure ? ReorderPositionsFailure::DatabaseFailed : null;
    }

    /**
     * Whether the position is archived. An unknown position is not.
     */
    #[\NoDiscard]
    public function isArchived(string $positionId): bool|IsArchivedFailure
    {
        $position = $this->store->findPosition($positionId);

        return match (true) {
            FindPositionFailure::NotFound === $position => false,
            FindPositionFailure::DatabaseFailed === $position => IsArchivedFailure::DatabaseFailed,
            $position instanceof Position => $position->isArchived,
        };
    }

    /**
     * Archives the position or brings it back; a position brought back
     * goes to the end of the order.
     */
    #[\NoDiscard]
    public function archivePosition(string $id, bool $archived): ArchivePositionFailure|Position
    {
        $position = $this->store->findPosition($id);
        if ($position instanceof FindPositionFailure) {
            return match ($position) {
                FindPositionFailure::NotFound => ArchivePositionFailure::UnknownPosition,
                FindPositionFailure::DatabaseFailed => ArchivePositionFailure::DatabaseFailed,
            };
        }
        if ($position->isArchived === $archived) {
            return $position;
        }
        $sortOrder = $position->sortOrder;
        if (!$archived) {
            $sortOrder = $this->store->nextPositionSortOrder();
            if ($sortOrder instanceof NextPositionSortOrderFailure) {
                return ArchivePositionFailure::DatabaseFailed;
            }
        }
        $changed = new Position($position->id, $position->displayName, $sortOrder, $position->abbreviation, $position->isCharge, $archived);

        return $this->store->savePosition($changed) instanceof StoreSavePositionFailure ? ArchivePositionFailure::DatabaseFailed : $changed;
    }

    #[\NoDiscard]
    public function deletePosition(string $id): ?DeletePositionFailure
    {
        $position = $this->store->findPosition($id);
        if ($position instanceof FindPositionFailure) {
            return match ($position) {
                FindPositionFailure::NotFound => DeletePositionFailure::UnknownPosition,
                FindPositionFailure::DatabaseFailed => DeletePositionFailure::DatabaseFailed,
            };
        }
        $held = $this->store->hasAssignments(null, $id);
        if ($held instanceof HasAssignmentsFailure) {
            return DeletePositionFailure::DatabaseFailed;
        }
        if ($held) {
            return DeletePositionFailure::PositionHeld;
        }

        return $this->store->deletePosition($id) instanceof StoreDeletePositionFailure ? DeletePositionFailure::DatabaseFailed : null;
    }

    /**
     * Lets the member hold the position in the semester. The member must
     * be one the member directory lists.
     */
    #[\NoDiscard]
    public function addAssignment(string $semesterId, string $positionId, string $memberId): ?AddAssignmentFailure
    {
        $semester = $this->semester($semesterId);
        if ($semester instanceof SemesterFailure) {
            return match ($semester) {
                SemesterFailure::UnknownSemester => AddAssignmentRefused::UnknownSemester,
                SemesterFailure::DatabaseFailed => AddAssignmentRefused::DatabaseFailed,
            };
        }
        $position = $this->store->findPosition($positionId);
        if ($position instanceof FindPositionFailure) {
            return match ($position) {
                FindPositionFailure::NotFound => AddAssignmentRefused::UnknownPosition,
                FindPositionFailure::DatabaseFailed => AddAssignmentRefused::DatabaseFailed,
            };
        }
        if ($position->isArchived) {
            return AddAssignmentRefused::Archived;
        }
        $members = $this->members->members();
        if ($members instanceof MembersFailure) {
            return match (true) {
                $members instanceof MembersDenied => new AddAssignmentDenied($members->principalIsAnonymous),
                $members instanceof MembersUnavailable => AddAssignmentRefused::MembersUnavailable,
            };
        }
        $known = array_map(static fn (DirectoryMember $member): string => $member->id, $members);
        if (!in_array($memberId, $known, true)) {
            return AddAssignmentRefused::UnknownMember;
        }

        return $this->store->addAssignment($semesterId, new Assignment($positionId, $memberId)) instanceof StoreAddAssignmentFailure
            ? AddAssignmentRefused::DatabaseFailed
            : null;
    }

    /**
     * Records whether the Convent discharged a held Charge, or takes the
     * decision back (null). Nobody changes their own.
     */
    #[\NoDiscard]
    public function discharge(string $semesterId, string $positionId, string $memberId, ?bool $discharged, bool $own): ?DischargeFailure
    {
        $semester = $this->semester($semesterId);
        if ($semester instanceof SemesterFailure) {
            return match ($semester) {
                SemesterFailure::UnknownSemester => DischargeFailure::UnknownSemester,
                SemesterFailure::DatabaseFailed => DischargeFailure::DatabaseFailed,
            };
        }
        $held = $this->store->assignments($semesterId);
        if ($held instanceof StoreAssignmentsFailure) {
            return DischargeFailure::DatabaseFailed;
        }
        $assignment = new Assignment($positionId, $memberId, $discharged);
        if (!in_array($assignment->positionId.' '.$assignment->memberId, array_map(
            static fn (Assignment $entry): string => $entry->positionId.' '.$entry->memberId,
            $held,
        ), true)) {
            return DischargeFailure::NotHeld;
        }
        $position = $this->store->findPosition($positionId);
        if ($position instanceof FindPositionFailure) {
            return match ($position) {
                FindPositionFailure::NotFound => DischargeFailure::UnknownPosition,
                FindPositionFailure::DatabaseFailed => DischargeFailure::DatabaseFailed,
            };
        }
        if (!$position->isCharge) {
            return DischargeFailure::NotACharge;
        }
        if ($own) {
            return DischargeFailure::OwnCharge;
        }

        return $this->store->setDischarged($semesterId, $assignment) instanceof StoreSetDischargedFailure
            ? DischargeFailure::DatabaseFailed
            : null;
    }

    #[\NoDiscard]
    public function removeAssignment(string $semesterId, string $positionId, string $memberId): ?RemoveAssignmentFailure
    {
        $semester = $this->semester($semesterId);
        if ($semester instanceof SemesterFailure) {
            return match ($semester) {
                SemesterFailure::UnknownSemester => RemoveAssignmentFailure::UnknownSemester,
                SemesterFailure::DatabaseFailed => RemoveAssignmentFailure::DatabaseFailed,
            };
        }

        return $this->store->removeAssignment($semesterId, new Assignment($positionId, $memberId)) instanceof StoreRemoveAssignmentFailure
            ? RemoveAssignmentFailure::DatabaseFailed
            : null;
    }
}
