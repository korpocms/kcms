<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsPermission;
use Kcms\Features\DistributionLists\Domain\PublicApi\ForgetMemberDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\ForgetMemberFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\ForgetMemberUnavailable;
use Kcms\Features\Members\Domain\Extensions\MemberDeletedFailure;
use Kcms\Features\Members\Domain\Extensions\MemberDeletionListener;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;

/**
 * Removes what a deleted member chose on the Verteiler and where they
 * were added by hand (PRD 014). Deleting a member needs
 * members.all.manage, which lends distributionLists.members.manage for
 * this step.
 */
final readonly class DistributionListsMemberDeletion implements MemberDeletionListener
{
    public function __construct(
        private DistributionListsFacade $lists,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function memberDeleted(string $memberRef): ?MemberDeletedFailure
    {
        $failure = $this->security->delegate(MembersPermission::AllManage, [DistributionListsPermission::MembersManage], fn (): ?ForgetMemberFailure => $this->lists->forgetMember($memberRef));

        return match (true) {
            null === $failure => null,
            $failure instanceof DelegateFailure, $failure instanceof ForgetMemberDenied => MemberDeletedFailure::Denied,
            $failure instanceof ForgetMemberUnavailable => MemberDeletedFailure::Failed,
        };
    }
}
