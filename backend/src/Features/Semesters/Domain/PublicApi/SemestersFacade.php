<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Semesters\Domain\Extensions\DirectoryMember;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\Internal\Assembly\SemestersAssembly;
use Kcms\Features\Semesters\Domain\Internal\OwnMember;
use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;
use Kcms\Features\Semesters\Domain\Model\SemestersRejected;
use Kcms\Features\Semesters\Domain\Model\SemestersRejection;

/**
 * Semesters, positions, and who holds which position in a semester
 * (PRD 005). Reading needs semesters.view, changing semesters.manage,
 * discharging Chargen semesters.discharge, which semesters.manage does
 * not include.
 * Member names come from the MemberDirectory, which may check
 * permissions of its own.
 */
final class SemestersFacade
{
    private ?SemestersAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Security $security,
        private readonly MemberDirectory $members,
    ) {}

    /**
     * @return list<SemesterView> newest first
     */
    public function semesters(): array
    {
        $this->security->require(SemestersPermission::View);

        return array_map(self::semesterView(...), $this->assembly()->semesters()->semesters());
    }

    /**
     * @throws SemestersFailed if the semester does not exist
     */
    public function semester(string $id): SemesterDetails
    {
        $this->security->require(SemestersPermission::View);

        return $this->details($id);
    }

    /**
     * Creates a semester when the ID is null, otherwise changes it.
     *
     * @throws SemestersFailed if a semester to change does not exist, or the period is invalid
     */
    public function saveSemester(?string $id, string $displayName, string $startsOn, string $endsOn): SemesterView
    {
        $this->security->require(SemestersPermission::Manage);

        return self::semesterView(self::attempt(fn (): Semester => $this->assembly()->semesters()->saveSemester($id, $displayName, $startsOn, $endsOn)));
    }

    /**
     * @throws SemestersFailed if the semester does not exist or positions are held in it
     */
    public function deleteSemester(string $id): void
    {
        $this->security->require(SemestersPermission::Manage);
        self::attempt(fn () => $this->assembly()->semesters()->deleteSemester($id));
    }

    /**
     * @return list<PositionView> the active ones by sort order and display
     *                            name, then the archived ones by display name
     */
    public function positions(): array
    {
        $this->security->require(SemestersPermission::View);

        return array_map(self::positionView(...), $this->assembly()->semesters()->positions());
    }

    /**
     * The positions the member holds in the semester that includes the
     * day, for building the principal of the member's account (ADR 036).
     * It runs before the request has a principal, so it checks no
     * permission.
     *
     * @param string $day in the form Y-m-d
     *
     * @return list<PositionView> ordered by sort order and display name
     */
    #[Unprotected]
    public function positionsHeldOn(string $memberRef, string $day): array
    {
        return array_map(self::positionView(...), $this->assembly()->semesters()->positionsHeldOn($memberRef, $day));
    }

    /**
     * Whether the position is archived, so its permissions stay as they
     * are (PRD 005). Access asks it before it changes a group's
     * permissions, under that feature's own permission check, so it
     * checks none. An unknown position is not archived.
     */
    #[Unprotected]
    public function isPositionArchived(string $id): bool
    {
        return $this->assembly()->semesters()->isArchived($id);
    }

    /**
     * Creates a position at the end of the order when the ID is null,
     * otherwise changes it. A Charge needs a Kürzel; an Amt keeps none. An
     * archived position is not changed.
     *
     * @throws SemestersFailed if a position to change does not exist or is archived, or a Charge has no Kürzel
     */
    public function savePosition(?string $id, string $displayName, ?string $abbreviation, bool $isCharge): PositionView
    {
        $this->security->require(SemestersPermission::Manage);

        return self::positionView(self::attempt(fn (): Position => $this->assembly()->semesters()->savePosition($id, $displayName, $abbreviation, $isCharge)));
    }

    /**
     * Puts the positions in the order of the IDs; unknown IDs are ignored.
     *
     * @param list<string> $ids
     *
     * @return list<PositionView> in the new order
     */
    public function reorderPositions(array $ids): array
    {
        $this->security->require(SemestersPermission::Manage);
        $this->assembly()->semesters()->reorderPositions($ids);

        return array_map(self::positionView(...), $this->assembly()->semesters()->positions());
    }

    /**
     * Archives the position or brings it back. An archived position can no
     * longer be assigned; its assignments stay.
     *
     * @throws SemestersFailed if the position does not exist
     */
    public function archivePosition(string $id, bool $archived): PositionView
    {
        $this->security->require(SemestersPermission::Manage);

        return self::positionView(self::attempt(fn (): Position => $this->assembly()->semesters()->archivePosition($id, $archived)));
    }

    /**
     * @throws SemestersFailed if the position does not exist or is held in a semester
     */
    public function deletePosition(string $id): void
    {
        $this->security->require(SemestersPermission::Manage);
        self::attempt(fn () => $this->assembly()->semesters()->deletePosition($id));
    }

    /**
     * @throws SemestersFailed if the semester, the position, or the member does not exist, or the position is archived
     */
    public function addAssignment(string $semesterId, string $positionId, string $memberId): SemesterDetails
    {
        $this->security->require(SemestersPermission::Manage);
        self::attempt(fn () => $this->assembly()->semesters()->addAssignment($semesterId, $positionId, $memberId));

        return $this->details($semesterId);
    }

    /**
     * @throws SemestersFailed if the semester does not exist
     */
    public function removeAssignment(string $semesterId, string $positionId, string $memberId): SemesterDetails
    {
        $this->security->require(SemestersPermission::Manage);
        self::attempt(fn () => $this->assembly()->semesters()->removeAssignment($semesterId, $positionId, $memberId));

        return $this->details($semesterId);
    }

    /**
     * Marks a held Charge as discharged by the Convent, or takes that back.
     * Needs semesters.discharge; nobody changes their own.
     *
     * @throws SemestersFailed if the semester does not exist, the member does not hold the position in it, the position is no Charge, or the Charge is the caller's own
     */
    public function discharge(string $semesterId, string $positionId, string $memberId, bool $discharged): SemesterDetails
    {
        $this->security->require(SemestersPermission::Discharge);
        $own = $this->security->principal()->belongsTo(new OwnMember($memberId));
        self::attempt(fn () => $this->assembly()->semesters()->discharge($semesterId, $positionId, $memberId, $discharged, $own));

        return $this->details($semesterId);
    }

    /**
     * @return list<MemberChoice>
     */
    public function memberChoices(): array
    {
        $this->security->require(SemestersPermission::View);

        return array_map(
            static fn (DirectoryMember $member): MemberChoice => new MemberChoice($member->id, $member->name),
            $this->assembly()->semesters()->members(),
        );
    }

    private function details(string $id): SemesterDetails
    {
        $semesters = $this->assembly()->semesters();
        $semester = self::attempt(fn (): Semester => $semesters->semester($id));
        $names = $semesters->memberNames();
        $charges = array_column(array_map(
            static fn (Position $position): array => [$position->id, $position->isCharge],
            $semesters->positions(),
        ), 1, 0);
        $principal = $this->security->principal();
        $discharges = $principal->holds(SemestersPermission::Discharge);

        return new SemesterDetails(
            self::semesterView($semester),
            array_map(
                static fn (Assignment $assignment): AssignmentView => new AssignmentView(
                    $assignment->positionId,
                    $assignment->memberId,
                    $names[$assignment->memberId] ?? '',
                    $assignment->isDischarged,
                    $discharges && ($charges[$assignment->positionId] ?? false) && !$principal->belongsTo(new OwnMember($assignment->memberId)),
                ),
                $semesters->assignments($id),
            ),
        );
    }

    /**
     * @template T
     *
     * @param \Closure(): T $operation
     *
     * @return T
     *
     * @throws SemestersFailed
     */
    private static function attempt(\Closure $operation): mixed
    {
        try {
            return $operation();
        } catch (SemestersRejected $rejected) {
            throw new SemestersFailed(match ($rejected->rejection) {
                SemestersRejection::UnknownSemester => SemestersProblem::UnknownSemester,
                SemestersRejection::UnknownPosition => SemestersProblem::UnknownPosition,
                SemestersRejection::UnknownMember => SemestersProblem::UnknownMember,
                SemestersRejection::InvalidPeriod => SemestersProblem::InvalidPeriod,
                SemestersRejection::InUse => SemestersProblem::InUse,
                SemestersRejection::NotACharge => SemestersProblem::NotACharge,
                SemestersRejection::OwnCharge => SemestersProblem::OwnCharge,
                SemestersRejection::AbbreviationMissing => SemestersProblem::AbbreviationMissing,
                SemestersRejection::Archived => SemestersProblem::Archived,
            }, $rejected->getMessage(), $rejected);
        }
    }

    private static function semesterView(Semester $semester): SemesterView
    {
        return new SemesterView($semester->id, $semester->displayName, $semester->startsOn, $semester->endsOn);
    }

    private static function positionView(Position $position): PositionView
    {
        return new PositionView($position->id, $position->displayName, $position->sortOrder, $position->abbreviation, $position->isCharge, $position->isArchived);
    }

    private function assembly(): SemestersAssembly
    {
        return $this->assembly ??= new SemestersAssembly($this->persistence, $this->members);
    }
}
