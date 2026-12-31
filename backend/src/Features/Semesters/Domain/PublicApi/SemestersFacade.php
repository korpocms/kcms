<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Semesters\Domain\Extensions\DirectoryMember;
use Kcms\Features\Semesters\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\Extensions\MembersDenied;
use Kcms\Features\Semesters\Domain\Extensions\MembersFailure;
use Kcms\Features\Semesters\Domain\Extensions\MembershipsDenied;
use Kcms\Features\Semesters\Domain\Extensions\MembershipsFailure;
use Kcms\Features\Semesters\Domain\Extensions\MembershipsUnavailable;
use Kcms\Features\Semesters\Domain\Extensions\MembersUnavailable;
use Kcms\Features\Semesters\Domain\Internal\AddAssignmentDenied as ServiceAddAssignmentDenied;
use Kcms\Features\Semesters\Domain\Internal\AddAssignmentFailure as ServiceAddAssignmentFailure;
use Kcms\Features\Semesters\Domain\Internal\AddAssignmentRefused as ServiceAddAssignmentRefused;
use Kcms\Features\Semesters\Domain\Internal\ArchivePositionFailure as ServiceArchivePositionFailure;
use Kcms\Features\Semesters\Domain\Internal\Assembly\SemestersAssembly;
use Kcms\Features\Semesters\Domain\Internal\AssignmentsFailure;
use Kcms\Features\Semesters\Domain\Internal\DeletePositionFailure as ServiceDeletePositionFailure;
use Kcms\Features\Semesters\Domain\Internal\DeleteSemesterFailure as ServiceDeleteSemesterFailure;
use Kcms\Features\Semesters\Domain\Internal\DischargeFailure as ServiceDischargeFailure;
use Kcms\Features\Semesters\Domain\Internal\FoundAssignment;
use Kcms\Features\Semesters\Domain\Internal\FoundSemester;
use Kcms\Features\Semesters\Domain\Internal\IsArchivedFailure as ServiceIsArchivedFailure;
use Kcms\Features\Semesters\Domain\Internal\OwnMember;
use Kcms\Features\Semesters\Domain\Internal\PositionHoldersOnFailure as ServicePositionHoldersOnFailure;
use Kcms\Features\Semesters\Domain\Internal\PositionsFailure as ServicePositionsFailure;
use Kcms\Features\Semesters\Domain\Internal\PositionsHeldOnFailure as ServicePositionsHeldOnFailure;
use Kcms\Features\Semesters\Domain\Internal\PositionsOfMemberFailure as ServicePositionsOfMemberFailure;
use Kcms\Features\Semesters\Domain\Internal\RemoveAssignmentFailure as ServiceRemoveAssignmentFailure;
use Kcms\Features\Semesters\Domain\Internal\ReorderPositionsFailure as ServiceReorderPositionsFailure;
use Kcms\Features\Semesters\Domain\Internal\SavePositionFailure as ServiceSavePositionFailure;
use Kcms\Features\Semesters\Domain\Internal\SaveSemesterFailure as ServiceSaveSemesterFailure;
use Kcms\Features\Semesters\Domain\Internal\SaveSettingsFailure as ServiceSaveSettingsFailure;
use Kcms\Features\Semesters\Domain\Internal\SearchAssignmentsDenied as ServiceSearchAssignmentsDenied;
use Kcms\Features\Semesters\Domain\Internal\SearchAssignmentsFailure as ServiceSearchAssignmentsFailure;
use Kcms\Features\Semesters\Domain\Internal\SearchAssignmentsUnavailable as ServiceSearchAssignmentsUnavailable;
use Kcms\Features\Semesters\Domain\Internal\SearchSemestersFailure as ServiceSearchSemestersFailure;
use Kcms\Features\Semesters\Domain\Internal\SemesterFailure as ServiceSemesterFailure;
use Kcms\Features\Semesters\Domain\Internal\SemesterJubilees;
use Kcms\Features\Semesters\Domain\Internal\SemestersFailure as ServiceSemestersFailure;
use Kcms\Features\Semesters\Domain\Internal\SettingsFailure as ServiceSettingsFailure;
use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\AssignmentOrder;
use Kcms\Features\Semesters\Domain\Model\AssignmentSearchQuery;
use Kcms\Features\Semesters\Domain\Model\DayRange;
use Kcms\Features\Semesters\Domain\Model\Jubilee;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;
use Kcms\Features\Semesters\Domain\Model\SemesterSearchQuery;
use Kcms\Features\Semesters\Domain\Model\ValueFilter;
use Psr\Log\LoggerInterface;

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
        private readonly LoggerInterface $logger,
        private readonly MemberDirectory $members,
        // ponytail: defaults until the Kernel passes its clock.
        private readonly Clock $clock = new SystemClock(),
    ) {}

    /**
     * @return list<SemesterView>|SemestersFailure newest first
     */
    #[\NoDiscard]
    public function semesters(): array|SemestersFailure
    {
        $denied = $this->security->require(SemestersPermission::View);
        if (null !== $denied) {
            return new SemestersDenied($denied->principalIsAnonymous);
        }
        $semesters = $this->assembly()->semesters()->semesters();

        return $semesters instanceof ServiceSemestersFailure ? SemestersUnavailable::DatabaseFailed : array_map(self::semesterView(...), $semesters);
    }

    #[\NoDiscard]
    public function semester(string $id): SemesterDetails|SemesterFailure
    {
        $denied = $this->security->require(SemestersPermission::View);
        if (null !== $denied) {
            return new SemesterDenied($denied->principalIsAnonymous);
        }

        return $this->details($id);
    }

    /**
     * Searches semesters by name and dates (PRD 011). Sorted by relevance,
     * the best match comes first and ties go to the newer semester; only
     * the newest 200 matches are ranked (ADR 044). Without words, and with
     * the Start sort, semesters are paged by their start. When fewer than
     * 3 semesters match and the query has no phrase, names close to the
     * words are added as guesses.
     */
    #[\NoDiscard]
    public function searchSemesters(SemesterQuery $query): SearchSemestersFailure|SemesterPage
    {
        $denied = $this->security->require(SemestersPermission::View);
        if (null !== $denied) {
            return new SearchSemestersDenied($denied->principalIsAnonymous);
        }
        $found = $this->assembly()->semesterSearch()->search(new SemesterSearchQuery(
            $query->words,
            $query->phrases,
            $query->excluded,
            array_map(self::dayRange(...), $query->starts),
            array_map(self::dayRange(...), $query->ends),
            SemesterSort::Relevance === $query->sort,
            SortDirection::Descending === $query->direction,
            $query->offset,
            $query->limit,
        ));
        if ($found instanceof ServiceSearchSemestersFailure) {
            return SearchSemestersUnavailable::DatabaseFailed;
        }

        return new SemesterPage(array_map(
            static fn (FoundSemester $hit): SemesterHit => new SemesterHit(
                $hit->semester->id,
                $hit->semester->displayName,
                $hit->semester->startsOn,
                $hit->semester->endsOn(),
                $hit->score,
                $hit->highlights,
            ),
            $found->semesters,
        ), $found->total);
    }

    /**
     * Searches who held which position in which semester (PRD 011), with
     * the members' names from the member directory, which may check
     * permissions of its own. Sorted by relevance, the best match comes
     * first and ties go to the newer semester; only the newest 200 matches
     * are ranked (ADR 044). Without words it sorts like the Semester sort,
     * newest first. The Member sort orders the newest 5000 matches. When
     * no assignment matches and the query has no phrase, names close to
     * the words are offered as guesses, member names also by how
     * they sound.
     */
    #[\NoDiscard]
    public function searchAssignments(AssignmentQuery $query): AssignmentPage|SearchAssignmentsFailure
    {
        $denied = $this->security->require(SemestersPermission::View);
        if (null !== $denied) {
            return new SearchAssignmentsDenied($denied->principalIsAnonymous);
        }
        $charges = in_array(PositionKind::Charge, $query->kinds, true);
        $offices = in_array(PositionKind::Office, $query->kinds, true);
        $found = $this->assembly()->assignmentSearch()->search(new AssignmentSearchQuery(
            $query->words,
            $query->phrases,
            $query->excluded,
            array_map(self::valueFilter(...), $query->members),
            array_map(self::valueFilter(...), $query->semesters),
            array_map(self::valueFilter(...), $query->positions),
            $charges === $offices ? null : $charges,
            $query->discharged,
            array_map(self::dayRange(...), $query->starts),
            match ($query->sort) {
                AssignmentSort::Relevance => AssignmentOrder::Relevance,
                AssignmentSort::Semester => AssignmentOrder::Semester,
                AssignmentSort::Position => AssignmentOrder::Position,
                AssignmentSort::Member => AssignmentOrder::Member,
            },
            SortDirection::Descending === $query->direction,
            $query->offset,
            $query->limit,
        ));
        if ($found instanceof ServiceSearchAssignmentsFailure) {
            return match (true) {
                $found instanceof ServiceSearchAssignmentsDenied => new SearchAssignmentsDenied($found->principalIsAnonymous),
                $found instanceof ServiceSearchAssignmentsUnavailable => match ($found) {
                    ServiceSearchAssignmentsUnavailable::MembersUnavailable => SearchAssignmentsUnavailable::MembersUnavailable,
                    ServiceSearchAssignmentsUnavailable::DatabaseFailed => SearchAssignmentsUnavailable::DatabaseFailed,
                },
            };
        }

        return new AssignmentPage(array_map(
            static fn (FoundAssignment $hit): AssignmentHit => new AssignmentHit(
                $hit->semester->id,
                $hit->semester->displayName,
                $hit->semester->startsOn,
                $hit->position->id,
                $hit->position->displayName,
                $hit->position->abbreviation,
                $hit->position->isCharge,
                $hit->assignment->memberId,
                $hit->memberName,
                $hit->assignment->isDischarged,
                $hit->score,
                new AssignmentHighlights($hit->positionHighlights, $hit->semesterHighlights, $hit->memberHighlights),
            ),
            $found->assignments,
        ), $found->total);
    }

    /**
     * Creates a semester when the ID is null, otherwise changes it. It
     * lasts until the next semester starts; no two start on the same day.
     */
    #[\NoDiscard]
    public function saveSemester(?string $id, string $displayName, string $startsOn): SaveSemesterFailure|SemesterView
    {
        $denied = $this->security->require(SemestersPermission::Manage);
        if (null !== $denied) {
            return new SaveSemesterDenied($denied->principalIsAnonymous);
        }
        $semester = $this->assembly()->semesters()->saveSemester($id, $displayName, $startsOn);
        if ($semester instanceof ServiceSaveSemesterFailure) {
            return match ($semester) {
                ServiceSaveSemesterFailure::UnknownSemester => SaveSemesterRefused::UnknownSemester,
                ServiceSaveSemesterFailure::StartDateTaken => SaveSemesterRefused::StartDateTaken,
                ServiceSaveSemesterFailure::RandomnessFailed => SaveSemesterRefused::RandomnessFailed,
                ServiceSaveSemesterFailure::DatabaseFailed => SaveSemesterRefused::DatabaseFailed,
            };
        }

        return self::semesterView($semester);
    }

    #[\NoDiscard]
    public function deleteSemester(string $id): ?DeleteSemesterFailure
    {
        $denied = $this->security->require(SemestersPermission::Manage);
        if (null !== $denied) {
            return new DeleteSemesterDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->semesters()->deleteSemester($id);

        return match ($refused) {
            null => null,
            ServiceDeleteSemesterFailure::UnknownSemester => DeleteSemesterRefused::UnknownSemester,
            ServiceDeleteSemesterFailure::PositionsHeld => DeleteSemesterRefused::PositionsHeld,
            ServiceDeleteSemesterFailure::DatabaseFailed => DeleteSemesterRefused::DatabaseFailed,
        };
    }

    /**
     * @return list<PositionView>|PositionsFailure the active ones by sort
     *                                             order and display name,
     *                                             then the archived ones by
     *                                             display name
     */
    #[\NoDiscard]
    public function positions(): array|PositionsFailure
    {
        $denied = $this->security->require(SemestersPermission::View);
        if (null !== $denied) {
            return new PositionsDenied($denied->principalIsAnonymous);
        }
        $positions = $this->assembly()->semesters()->positions();

        return $positions instanceof ServicePositionsFailure ? PositionsUnavailable::DatabaseFailed : array_map(self::positionView(...), $positions);
    }

    /**
     * Every position with its display name, as groups that other features
     * grant access to (ADR 036). Every logged-in user may read it, because
     * whoever grants a position access to an object picks it by name,
     * without semesters.view.
     *
     * @return list<PositionView>|PositionGroupsFailure the active ones by
     *                                                  sort order and display
     *                                                  name, then the archived
     *                                                  ones by display name
     */
    #[Unprotected]
    #[\NoDiscard]
    public function positionGroups(): array|PositionGroupsFailure
    {
        if ($this->security->principal()->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            $denied = $this->security->require(SemestersPermission::View);
            if (null !== $denied) {
                return new PositionGroupsDenied($denied->principalIsAnonymous);
            }
        }
        $positions = $this->assembly()->semesters()->positions();

        return $positions instanceof ServicePositionsFailure ? PositionGroupsUnavailable::DatabaseFailed : array_map(self::positionView(...), $positions);
    }

    /**
     * The positions whose permissions the member has on the day, for
     * building the principal of the member's account (ADR 036). They are
     * the positions of every semester whose soft boundaries include the
     * day: from its start minus the handover period until the next start
     * plus the handover period, so outgoing and incoming office holders
     * both have them during the handover (PRD 005). It runs before the
     * request has a principal, so it checks no permission.
     *
     * @param string $day in the form Y-m-d
     *
     * @return list<PositionView>|PositionsHeldOnFailure ordered by sort order and display name
     */
    #[Unprotected]
    #[\NoDiscard]
    public function positionsHeldOn(string $memberRef, string $day): array|PositionsHeldOnFailure
    {
        $positions = $this->assembly()->semesters()->positionsHeldOn($memberRef, $day);

        return $positions instanceof ServicePositionsHeldOnFailure ? PositionsHeldOnFailure::DatabaseFailed : array_map(self::positionView(...), $positions);
    }

    /**
     * Who holds which position on the day, for all members at once and by
     * the same rule as positionsHeldOn(), handover period included.
     *
     * @param string $day in the form Y-m-d
     *
     * @return array<string, list<string>>|PositionHoldersOnFailure the position IDs by member,
     *                                                              ordered by sort order and
     *                                                              display name; members
     *                                                              without one are left out
     */
    #[\NoDiscard]
    public function positionHoldersOn(string $day): array|PositionHoldersOnFailure
    {
        $denied = $this->security->require(SemestersPermission::View);
        if (null !== $denied) {
            return new PositionHoldersOnDenied($denied->principalIsAnonymous);
        }
        $holders = $this->assembly()->semesters()->positionHoldersOn($day);

        return $holders instanceof ServicePositionHoldersOnFailure ? PositionHoldersOnUnavailable::DatabaseFailed : $holders;
    }

    #[\NoDiscard]
    public function settings(): SemestersSettingsView|SettingsFailure
    {
        $denied = $this->security->require(SemestersPermission::Manage);
        if (null !== $denied) {
            return new SettingsDenied($denied->principalIsAnonymous);
        }
        $handoverDays = $this->assembly()->semesters()->handoverDays();

        return $handoverDays instanceof ServiceSettingsFailure ? SettingsUnavailable::DatabaseFailed : new SemestersSettingsView($handoverDays);
    }

    /**
     * Saves the handover period, between 0 and 90 days (PRD 005).
     */
    #[\NoDiscard]
    public function saveSettings(int $handoverDays): ?SaveSettingsFailure
    {
        $denied = $this->security->require(SemestersPermission::Manage);
        if (null !== $denied) {
            return new SaveSettingsDenied($denied->principalIsAnonymous);
        }
        $saved = $this->assembly()->semesters()->saveHandoverDays($handoverDays);

        return match ($saved) {
            null => null,
            ServiceSaveSettingsFailure::HandoverDaysOutOfRange => SaveSettingsRefused::HandoverDaysOutOfRange,
            ServiceSaveSettingsFailure::DatabaseFailed => SaveSettingsRefused::DatabaseFailed,
        };
    }

    /**
     * Every position the member held, for the member's profile. Every
     * logged-in user may read it for the members they may see; others
     * answer as unknown (ADR 039).
     *
     * @return list<MemberPositionView>|PositionsOfMemberFailure ordered by the semester's start
     */
    #[Unprotected]
    #[\NoDiscard]
    public function positionsOfMember(string $memberRef): array|PositionsOfMemberFailure
    {
        if ($this->security->principal()->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            return new PositionsOfMemberDenied(true);
        }
        $visible = $this->members->isVisible($memberRef);
        if (true !== $visible) {
            return $visible instanceof IsVisibleFailure ? PositionsOfMemberUnavailable::MembersUnavailable : PositionsOfMemberRefused::UnknownMember;
        }
        $held = $this->assembly()->semesters()->positionsOfMember($memberRef);
        if ($held instanceof ServicePositionsOfMemberFailure) {
            return PositionsOfMemberUnavailable::DatabaseFailed;
        }
        $today = $this->clock->now()->setTimezone(InstanceTimeZone::zone())->format('Y-m-d');

        return array_map(
            static fn (array $entry): MemberPositionView => new MemberPositionView(
                $entry[0]->id,
                $entry[0]->displayName,
                $entry[0]->startsOn,
                $entry[0]->endsOn(),
                $entry[1]->id,
                $entry[1]->displayName,
                $entry[1]->abbreviation,
                $entry[1]->isCharge,
                $entry[2],
                $entry[0]->includes($today),
            ),
            $held,
        );
    }

    /**
     * Whether the position is archived, so its permissions stay as they
     * are (PRD 005). Access asks it before it changes a group's
     * permissions, under that feature's own permission check, so it
     * checks none. An unknown position is not archived.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function isPositionArchived(string $id): bool|IsPositionArchivedFailure
    {
        $archived = $this->assembly()->semesters()->isArchived($id);

        return $archived instanceof ServiceIsArchivedFailure ? IsPositionArchivedFailure::DatabaseFailed : $archived;
    }

    /**
     * Creates a position at the end of the order when the ID is null,
     * otherwise changes it. A Charge needs a Kürzel; an Amt keeps none. An
     * archived position is not changed.
     */
    #[\NoDiscard]
    public function savePosition(?string $id, string $displayName, ?string $abbreviation, bool $isCharge): PositionView|SavePositionFailure
    {
        $denied = $this->security->require(SemestersPermission::Manage);
        if (null !== $denied) {
            return new SavePositionDenied($denied->principalIsAnonymous);
        }
        $position = $this->assembly()->semesters()->savePosition($id, $displayName, $abbreviation, $isCharge);
        if ($position instanceof ServiceSavePositionFailure) {
            return match ($position) {
                ServiceSavePositionFailure::UnknownPosition => SavePositionRefused::UnknownPosition,
                ServiceSavePositionFailure::AbbreviationMissing => SavePositionRefused::AbbreviationMissing,
                ServiceSavePositionFailure::Archived => SavePositionRefused::Archived,
                ServiceSavePositionFailure::RandomnessFailed => SavePositionRefused::RandomnessFailed,
                ServiceSavePositionFailure::DatabaseFailed => SavePositionRefused::DatabaseFailed,
            };
        }

        return self::positionView($position);
    }

    /**
     * Puts the positions in the order of the IDs; unknown IDs are ignored.
     *
     * @param list<string> $ids
     *
     * @return list<PositionView>|ReorderPositionsFailure in the new order
     */
    #[\NoDiscard]
    public function reorderPositions(array $ids): array|ReorderPositionsFailure
    {
        $denied = $this->security->require(SemestersPermission::Manage);
        if (null !== $denied) {
            return new ReorderPositionsDenied($denied->principalIsAnonymous);
        }
        $semesters = $this->assembly()->semesters();
        if ($semesters->reorderPositions($ids) instanceof ServiceReorderPositionsFailure) {
            return ReorderPositionsUnavailable::DatabaseFailed;
        }
        $positions = $semesters->positions();

        return $positions instanceof ServicePositionsFailure ? ReorderPositionsUnavailable::DatabaseFailed : array_map(self::positionView(...), $positions);
    }

    /**
     * Archives the position or brings it back. An archived position can no
     * longer be assigned; its assignments stay.
     */
    #[\NoDiscard]
    public function archivePosition(string $id, bool $archived): ArchivePositionFailure|PositionView
    {
        $denied = $this->security->require(SemestersPermission::Manage);
        if (null !== $denied) {
            return new ArchivePositionDenied($denied->principalIsAnonymous);
        }
        $position = $this->assembly()->semesters()->archivePosition($id, $archived);
        if ($position instanceof ServiceArchivePositionFailure) {
            return match ($position) {
                ServiceArchivePositionFailure::UnknownPosition => ArchivePositionRefused::UnknownPosition,
                ServiceArchivePositionFailure::DatabaseFailed => ArchivePositionRefused::DatabaseFailed,
            };
        }

        return self::positionView($position);
    }

    #[\NoDiscard]
    public function deletePosition(string $id): ?DeletePositionFailure
    {
        $denied = $this->security->require(SemestersPermission::Manage);
        if (null !== $denied) {
            return new DeletePositionDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->semesters()->deletePosition($id);

        return match ($refused) {
            null => null,
            ServiceDeletePositionFailure::UnknownPosition => DeletePositionRefused::UnknownPosition,
            ServiceDeletePositionFailure::PositionHeld => DeletePositionRefused::PositionHeld,
            ServiceDeletePositionFailure::DatabaseFailed => DeletePositionRefused::DatabaseFailed,
        };
    }

    #[\NoDiscard]
    public function addAssignment(string $semesterId, string $positionId, string $memberId): AddAssignmentFailure|SemesterDetails
    {
        $denied = $this->security->require(SemestersPermission::Manage);
        if (null !== $denied) {
            return new AddAssignmentDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->semesters()->addAssignment($semesterId, $positionId, $memberId);
        if ($refused instanceof ServiceAddAssignmentFailure) {
            return match (true) {
                $refused instanceof ServiceAddAssignmentDenied => new AddAssignmentDenied($refused->principalIsAnonymous),
                $refused instanceof ServiceAddAssignmentRefused => match ($refused) {
                    ServiceAddAssignmentRefused::UnknownSemester => AddAssignmentRefused::UnknownSemester,
                    ServiceAddAssignmentRefused::UnknownPosition => AddAssignmentRefused::UnknownPosition,
                    ServiceAddAssignmentRefused::Archived => AddAssignmentRefused::Archived,
                    ServiceAddAssignmentRefused::UnknownMember => AddAssignmentRefused::UnknownMember,
                    ServiceAddAssignmentRefused::MembersUnavailable => AddAssignmentRefused::MembersUnavailable,
                    ServiceAddAssignmentRefused::DatabaseFailed => AddAssignmentRefused::DatabaseFailed,
                },
            };
        }
        $details = $this->details($semesterId);
        if ($details instanceof SemesterFailure) {
            return match (true) {
                $details instanceof SemesterDenied => new AddAssignmentDenied($details->principalIsAnonymous),
                $details instanceof SemesterRefused => match ($details) {
                    SemesterRefused::UnknownSemester => AddAssignmentRefused::UnknownSemester,
                    SemesterRefused::MembersUnavailable => AddAssignmentRefused::MembersUnavailable,
                    SemesterRefused::DatabaseFailed => AddAssignmentRefused::DatabaseFailed,
                },
            };
        }

        return $details;
    }

    #[\NoDiscard]
    public function removeAssignment(string $semesterId, string $positionId, string $memberId): RemoveAssignmentFailure|SemesterDetails
    {
        $denied = $this->security->require(SemestersPermission::Manage);
        if (null !== $denied) {
            return new RemoveAssignmentDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->semesters()->removeAssignment($semesterId, $positionId, $memberId);
        if (null !== $refused) {
            return match ($refused) {
                ServiceRemoveAssignmentFailure::UnknownSemester => RemoveAssignmentRefused::UnknownSemester,
                ServiceRemoveAssignmentFailure::DatabaseFailed => RemoveAssignmentRefused::DatabaseFailed,
            };
        }
        $details = $this->details($semesterId);
        if ($details instanceof SemesterFailure) {
            return match (true) {
                $details instanceof SemesterDenied => new RemoveAssignmentDenied($details->principalIsAnonymous),
                $details instanceof SemesterRefused => match ($details) {
                    SemesterRefused::UnknownSemester => RemoveAssignmentRefused::UnknownSemester,
                    SemesterRefused::MembersUnavailable => RemoveAssignmentRefused::MembersUnavailable,
                    SemesterRefused::DatabaseFailed => RemoveAssignmentRefused::DatabaseFailed,
                },
            };
        }

        return $details;
    }

    /**
     * Records whether the Convent discharged a held Charge, or takes the
     * decision back (null). Needs semesters.discharge; nobody changes their
     * own.
     */
    #[\NoDiscard]
    public function discharge(string $semesterId, string $positionId, string $memberId, ?bool $discharged): DischargeFailure|SemesterDetails
    {
        $denied = $this->security->require(SemestersPermission::Discharge);
        if (null !== $denied) {
            return new DischargeDenied($denied->principalIsAnonymous);
        }
        $own = $this->security->principal()->belongsTo(new OwnMember($memberId));
        $refused = $this->assembly()->semesters()->discharge($semesterId, $positionId, $memberId, $discharged, $own);
        if (null !== $refused) {
            return match ($refused) {
                ServiceDischargeFailure::UnknownSemester => DischargeRefused::UnknownSemester,
                ServiceDischargeFailure::NotHeld => DischargeRefused::NotHeld,
                ServiceDischargeFailure::UnknownPosition => DischargeRefused::UnknownPosition,
                ServiceDischargeFailure::NotACharge => DischargeRefused::NotACharge,
                ServiceDischargeFailure::OwnCharge => DischargeRefused::OwnCharge,
                ServiceDischargeFailure::DatabaseFailed => DischargeRefused::DatabaseFailed,
            };
        }
        $details = $this->details($semesterId);
        if ($details instanceof SemesterFailure) {
            return match (true) {
                $details instanceof SemesterDenied => new DischargeDenied($details->principalIsAnonymous),
                $details instanceof SemesterRefused => match ($details) {
                    SemesterRefused::UnknownSemester => DischargeRefused::UnknownSemester,
                    SemesterRefused::MembersUnavailable => DischargeRefused::MembersUnavailable,
                    SemesterRefused::DatabaseFailed => DischargeRefused::DatabaseFailed,
                },
            };
        }

        return $details;
    }

    /**
     * The Semesterjubiläen of the current and the next semester, the next
     * only if recorded: members whose membership reaches a round number of
     * semesters, the fifth and every tenth (PRD 005). Like birthdays, every logged-in
     * user sees them, without those who left or died.
     *
     * @return JubileesFailure|list<SemesterJubileesView> the current semester first
     */
    #[Unprotected]
    #[\NoDiscard]
    public function jubilees(): array|JubileesFailure
    {
        if ($this->security->principal()->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            $denied = $this->security->require(SemestersPermission::View);
            if (null !== $denied) {
                return new JubileesDenied($denied->principalIsAnonymous);
            }
        }
        $semesters = $this->assembly()->semesters()->semesters();
        if ($semesters instanceof ServiceSemestersFailure) {
            return JubileesUnavailable::DatabaseFailed;
        }
        $members = $this->members->memberships();
        if ($members instanceof MembershipsFailure) {
            return match (true) {
                $members instanceof MembershipsDenied => new JubileesDenied($members->principalIsAnonymous),
                $members instanceof MembershipsUnavailable => JubileesUnavailable::MembersUnavailable,
            };
        }
        $today = $this->clock->now()->setTimezone(InstanceTimeZone::zone())->format('Y-m-d');

        return array_map(
            static fn (array $entry): SemesterJubileesView => new SemesterJubileesView(
                $entry[0]->displayName,
                $entry[0]->startsOn,
                array_map(static fn (Jubilee $jubilee): JubileeView => new JubileeView($jubilee->memberId, $jubilee->name, $jubilee->semesterCount), $entry[1]),
            ),
            SemesterJubilees::of($semesters, $members, $today),
        );
    }

    /**
     * The members that can hold a position. Needs semesters.view and
     * whatever the member directory needs.
     *
     * @return list<MemberChoice>|MemberChoicesFailure
     */
    #[\NoDiscard]
    public function memberChoices(): array|MemberChoicesFailure
    {
        $denied = $this->security->require(SemestersPermission::View);
        if (null !== $denied) {
            return new MemberChoicesDenied($denied->principalIsAnonymous);
        }
        $members = $this->members->members();
        if ($members instanceof MembersFailure) {
            return match (true) {
                $members instanceof MembersDenied => new MemberChoicesDenied($members->principalIsAnonymous),
                $members instanceof MembersUnavailable => MemberChoicesUnavailable::MembersUnavailable,
            };
        }

        return array_map(
            static fn (DirectoryMember $member): MemberChoice => new MemberChoice($member->id, $member->name),
            $members,
        );
    }

    /**
     * The semester with who holds which position, for the public methods,
     * which map the failure to their own.
     */
    #[\NoDiscard]
    private function details(string $id): SemesterDetails|SemesterFailure
    {
        $semesters = $this->assembly()->semesters();
        $semester = $semesters->semester($id);
        if ($semester instanceof ServiceSemesterFailure) {
            return match ($semester) {
                ServiceSemesterFailure::UnknownSemester => SemesterRefused::UnknownSemester,
                ServiceSemesterFailure::DatabaseFailed => SemesterRefused::DatabaseFailed,
            };
        }
        $members = $this->members->members();
        if ($members instanceof MembersFailure) {
            return match (true) {
                $members instanceof MembersDenied => new SemesterDenied($members->principalIsAnonymous),
                $members instanceof MembersUnavailable => SemesterRefused::MembersUnavailable,
            };
        }
        $names = [];
        foreach ($members as $member) {
            $names[$member->id] = $member->name;
        }
        $assignments = $semesters->assignments($id);
        if ($assignments instanceof AssignmentsFailure) {
            return SemesterRefused::DatabaseFailed;
        }
        $positions = $semesters->positions();
        if ($positions instanceof ServicePositionsFailure) {
            return SemesterRefused::DatabaseFailed;
        }
        $charges = array_column(array_map(
            static fn (Position $position): array => [$position->id, $position->isCharge],
            $positions,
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
                $assignments,
            ),
        );
    }

    private static function semesterView(Semester $semester): SemesterView
    {
        return new SemesterView($semester->id, $semester->displayName, $semester->startsOn, $semester->endsOn());
    }

    private static function dayRange(DateRange $range): DayRange
    {
        return new DayRange($range->from, $range->to);
    }

    private static function valueFilter(NameFilter $filter): ValueFilter
    {
        return new ValueFilter($filter->values, $filter->negated);
    }

    private static function positionView(Position $position): PositionView
    {
        return new PositionView($position->id, $position->displayName, $position->sortOrder, $position->abbreviation, $position->isCharge, $position->isArchived);
    }

    private function assembly(): SemestersAssembly
    {
        return $this->assembly ??= new SemestersAssembly($this->persistence, $this->logger, $this->members);
    }
}
