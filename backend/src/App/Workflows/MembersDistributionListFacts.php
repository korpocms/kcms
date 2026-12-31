<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListPosition;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\MembersFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\PositionsFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\StatusesFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsPermission;
use Kcms\Features\Members\Domain\PublicApi\CurrentMember;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersDenied;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersFailure;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Members\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Members\Domain\PublicApi\StatusesDenied;
use Kcms\Features\Members\Domain\PublicApi\StatusesFailure as MembersStatusesFailure;
use Kcms\Features\Members\Domain\PublicApi\StatusesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\StatusView;
use Kcms\Features\Semesters\Domain\PublicApi\PositionHoldersOnDenied;
use Kcms\Features\Semesters\Domain\PublicApi\PositionHoldersOnFailure;
use Kcms\Features\Semesters\Domain\PublicApi\PositionHoldersOnUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsFailure as SemestersPositionsFailure;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\PositionView;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersPermission;

/**
 * The current members with their status and the positions they hold
 * today, the statuses of the Members feature, and the positions of the
 * Semesters feature for the Verteiler. Whoever may see the Verteiler sees
 * who is on each and why (PRD 014), so they are lent members.view and
 * semesters.view for exactly these reads (ADR 027). For one member, the
 * own profile lends them, or managing the members of the Verteiler.
 */
final readonly class MembersDistributionListFacts implements MemberFacts
{
    public function __construct(
        private MembersFacade $members,
        private SemestersFacade $semesters,
        private Security $security,
        private Clock $clock,
    ) {}

    #[\NoDiscard]
    public function members(): array|MembersFailure
    {
        $members = $this->security->delegate(
            DistributionListsPermission::View,
            [MembersPermission::View, SemestersPermission::View],
            fn (): array|MembersFailure => $this->membersWithPositions(),
        );

        return $members instanceof DelegateFailure ? MembersFailure::Denied : $members;
    }

    #[\NoDiscard]
    public function member(string $memberRef): ListMember|MemberFailure
    {
        // The profile frame decides who sees whom; it checks no permission of its own.
        $profile = $this->members->profile($memberRef);
        if ($profile instanceof ProfileFailure) {
            return ProfileRefused::DatabaseFailed === $profile ? MemberFailure::Failed : MemberFailure::UnknownMember;
        }
        // Everyone holds distributionLists.own.view, so it lends only for the own member.
        $members = $this->security->delegate(
            $profile->isOwn ? DistributionListsPermission::OwnView : DistributionListsPermission::MembersManage,
            [MembersPermission::View, SemestersPermission::View],
            fn (): array|MembersFailure => $this->membersWithPositions(),
        );
        if ($members instanceof DelegateFailure) {
            return MemberFailure::Denied;
        }
        if ($members instanceof MembersFailure) {
            return match ($members) {
                MembersFailure::Denied => MemberFailure::Denied,
                MembersFailure::Failed => MemberFailure::Failed,
            };
        }

        return array_find($members, static fn (ListMember $member): bool => $member->memberRef === $memberRef) ?? MemberFailure::Former;
    }

    #[\NoDiscard]
    public function statuses(): array|StatusesFailure
    {
        $statuses = $this->security->delegate(DistributionListsPermission::View, [MembersPermission::View], fn (): array|MembersStatusesFailure => $this->members->statuses());
        if ($statuses instanceof DelegateFailure) {
            return StatusesFailure::Denied;
        }
        if ($statuses instanceof MembersStatusesFailure) {
            return match (true) {
                $statuses instanceof StatusesDenied => StatusesFailure::Denied,
                $statuses instanceof StatusesUnavailable => StatusesFailure::Failed,
            };
        }

        return array_map(static fn (StatusView $status): ListStatus => new ListStatus($status->id, $status->displayName), $statuses);
    }

    #[\NoDiscard]
    public function positions(): array|PositionsFailure
    {
        $positions = $this->security->delegate(DistributionListsPermission::View, [SemestersPermission::View], fn (): array|SemestersPositionsFailure => $this->semesters->positions());
        if ($positions instanceof DelegateFailure) {
            return PositionsFailure::Denied;
        }
        if ($positions instanceof SemestersPositionsFailure) {
            return match (true) {
                $positions instanceof PositionsDenied => PositionsFailure::Denied,
                $positions instanceof PositionsUnavailable => PositionsFailure::Failed,
            };
        }

        return array_map(static fn (PositionView $position): ListPosition => new ListPosition($position->id, $position->displayName, $position->isArchived), $positions);
    }

    /**
     * The steps of members() and member(), which run with the lent permissions: the
     * current members, and who holds which position today in one call.
     *
     * @return list<ListMember>|MembersFailure
     */
    #[\NoDiscard]
    private function membersWithPositions(): array|MembersFailure
    {
        $members = $this->members->currentMembers();
        if ($members instanceof CurrentMembersFailure) {
            return match (true) {
                $members instanceof CurrentMembersDenied => MembersFailure::Denied,
                $members instanceof CurrentMembersUnavailable => MembersFailure::Failed,
            };
        }
        $holders = $this->semesters->positionHoldersOn($this->clock->now()->setTimezone(InstanceTimeZone::zone())->format('Y-m-d'));
        if ($holders instanceof PositionHoldersOnFailure) {
            return match (true) {
                $holders instanceof PositionHoldersOnDenied => MembersFailure::Denied,
                $holders instanceof PositionHoldersOnUnavailable => MembersFailure::Failed,
            };
        }

        return array_map(static fn (CurrentMember $member): ListMember => new ListMember($member->id, $member->name, $member->statusId, $holders[$member->id] ?? []), $members);
    }
}
