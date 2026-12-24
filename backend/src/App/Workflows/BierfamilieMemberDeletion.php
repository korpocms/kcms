<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamiliePermission;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ForgetMemberDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ForgetMemberFailure;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ForgetMemberUnavailable;
use Kcms\Features\Members\Domain\Extensions\MemberDeletedFailure;
use Kcms\Features\Members\Domain\Extensions\MemberDeletionListener;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;

/**
 * Removes a deleted member from every Bierfamilie. Deleting a member
 * needs members.all.manage, which lends bierfamilie.all.manage for this step.
 */
final readonly class BierfamilieMemberDeletion implements MemberDeletionListener
{
    public function __construct(
        private BierfamilieFacade $bierfamilie,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function memberDeleted(string $memberRef): ?MemberDeletedFailure
    {
        $failure = $this->security->delegate(MembersPermission::AllManage, [BierfamiliePermission::AllManage], fn (): ?ForgetMemberFailure => $this->bierfamilie->forgetMember($memberRef));

        return match (true) {
            null === $failure => null,
            $failure instanceof DelegateFailure, $failure instanceof ForgetMemberDenied => MemberDeletedFailure::Denied,
            $failure instanceof ForgetMemberUnavailable => MemberDeletedFailure::Failed,
        };
    }
}
