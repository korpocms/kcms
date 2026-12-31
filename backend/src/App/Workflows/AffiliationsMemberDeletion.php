<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsPermission;
use Kcms\Features\Affiliations\Domain\PublicApi\ForgetMemberDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\ForgetMemberFailure;
use Kcms\Features\Affiliations\Domain\PublicApi\ForgetMemberUnavailable;
use Kcms\Features\Members\Domain\Extensions\MemberDeletedFailure;
use Kcms\Features\Members\Domain\Extensions\MemberDeletionListener;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;

/**
 * Deletes the memberships of a deleted member in other associations
 * (PRD 017). Deleting a member needs members.all.manage, which lends
 * affiliations.all.manage for this step.
 */
final readonly class AffiliationsMemberDeletion implements MemberDeletionListener
{
    public function __construct(
        private AffiliationsFacade $affiliations,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function memberDeleted(string $memberRef): ?MemberDeletedFailure
    {
        $failure = $this->security->delegate(MembersPermission::AllManage, [AffiliationsPermission::AllManage], fn (): ?ForgetMemberFailure => $this->affiliations->forgetMember($memberRef));

        return match (true) {
            null === $failure => null,
            $failure instanceof DelegateFailure, $failure instanceof ForgetMemberDenied => MemberDeletedFailure::Denied,
            $failure instanceof ForgetMemberUnavailable => MemberDeletedFailure::Failed,
        };
    }
}
