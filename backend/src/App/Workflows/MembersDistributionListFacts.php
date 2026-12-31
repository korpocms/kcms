<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Extensions\MembersFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\StatusesFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsPermission;
use Kcms\Features\Members\Domain\PublicApi\CurrentMember;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersDenied;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersFailure;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Domain\PublicApi\StatusesDenied;
use Kcms\Features\Members\Domain\PublicApi\StatusesFailure as MembersStatusesFailure;
use Kcms\Features\Members\Domain\PublicApi\StatusesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\StatusView;

/**
 * The current members and the statuses of the Members feature for the
 * Verteiler. Whoever may see the Verteiler sees how many members each has
 * (PRD 014), so they are lent members.view for exactly these reads
 * (ADR 027).
 */
final readonly class MembersDistributionListFacts implements MemberFacts
{
    public function __construct(
        private MembersFacade $members,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function members(): array|MembersFailure
    {
        $members = $this->security->delegate(DistributionListsPermission::View, [MembersPermission::View], fn (): array|CurrentMembersFailure => $this->members->currentMembers());
        if ($members instanceof DelegateFailure) {
            return MembersFailure::Denied;
        }
        if ($members instanceof CurrentMembersFailure) {
            return match (true) {
                $members instanceof CurrentMembersDenied => MembersFailure::Denied,
                $members instanceof CurrentMembersUnavailable => MembersFailure::Failed,
            };
        }

        return array_map(static fn (CurrentMember $member): ListMember => new ListMember($member->id, $member->statusId), $members);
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
}
