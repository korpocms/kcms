<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenPermission;
use Kcms\Features\Chargieren\Domain\PublicApi\ForgetMemberDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\ForgetMemberFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\ForgetMemberUnavailable;
use Kcms\Features\Members\Domain\Extensions\MemberDeletedFailure;
use Kcms\Features\Members\Domain\Extensions\MemberDeletionListener;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;

/**
 * Removes a deleted member from every Chargiertermin (PRD 016). Deleting a
 * member needs members.all.manage, which lends chargieren.manage for this
 * step.
 */
final readonly class ChargierenMemberDeletion implements MemberDeletionListener
{
    public function __construct(
        private ChargierenFacade $chargieren,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function memberDeleted(string $memberRef): ?MemberDeletedFailure
    {
        $failure = $this->security->delegate(MembersPermission::AllManage, [ChargierenPermission::Manage], fn (): ?ForgetMemberFailure => $this->chargieren->forgetMember($memberRef));

        return match (true) {
            null === $failure => null,
            $failure instanceof DelegateFailure, $failure instanceof ForgetMemberDenied => MemberDeletedFailure::Denied,
            $failure instanceof ForgetMemberUnavailable => MemberDeletedFailure::Failed,
        };
    }
}
