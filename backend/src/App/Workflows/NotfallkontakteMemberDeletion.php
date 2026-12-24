<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\Extensions\MemberDeletedFailure;
use Kcms\Features\Members\Domain\Extensions\MemberDeletionListener;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ForgetMemberDenied;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ForgetMemberFailure;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ForgetMemberUnavailable;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontakteFacade;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontaktePermission;

/**
 * Removes the emergency contacts of a deleted member. Deleting a member
 * needs members.all.manage, which lends notfallkontakte.all.manage for this step.
 */
final readonly class NotfallkontakteMemberDeletion implements MemberDeletionListener
{
    public function __construct(
        private NotfallkontakteFacade $notfallkontakte,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function memberDeleted(string $memberRef): ?MemberDeletedFailure
    {
        $failure = $this->security->delegate(MembersPermission::AllManage, [NotfallkontaktePermission::AllManage], fn (): ?ForgetMemberFailure => $this->notfallkontakte->forgetMember($memberRef));

        return match (true) {
            null === $failure => null,
            $failure instanceof DelegateFailure, $failure instanceof ForgetMemberDenied => MemberDeletedFailure::Denied,
            $failure instanceof ForgetMemberUnavailable => MemberDeletedFailure::Failed,
        };
    }
}
