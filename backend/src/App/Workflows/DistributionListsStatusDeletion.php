<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsPermission;
use Kcms\Features\DistributionLists\Domain\PublicApi\ForgetStatusDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\ForgetStatusFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\ForgetStatusUnavailable;
use Kcms\Features\Members\Domain\Extensions\StatusDeletedFailure;
use Kcms\Features\Members\Domain\Extensions\StatusDeletionListener;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;

/**
 * Removes the rules of the Verteiler for a deleted status (PRD 014).
 * Deleting a status needs members.all.manage, which lends
 * distributionLists.manage for this step. It runs in the transaction of
 * the deletion: a failure rolls the deletion back.
 */
final readonly class DistributionListsStatusDeletion implements StatusDeletionListener
{
    public function __construct(
        private DistributionListsFacade $lists,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function statusDeleted(string $statusId): ?StatusDeletedFailure
    {
        $failure = $this->security->delegate(MembersPermission::AllManage, [DistributionListsPermission::Manage], fn (): ?ForgetStatusFailure => $this->lists->forgetStatus($statusId));

        return match (true) {
            null === $failure => null,
            $failure instanceof DelegateFailure, $failure instanceof ForgetStatusDenied => StatusDeletedFailure::Denied,
            $failure instanceof ForgetStatusUnavailable => StatusDeletedFailure::Failed,
        };
    }
}
