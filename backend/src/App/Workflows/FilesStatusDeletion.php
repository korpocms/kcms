<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\RevokeAllFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\FilesPermission;
use Kcms\Features\Members\Domain\Extensions\StatusDeletedFailure;
use Kcms\Features\Members\Domain\Extensions\StatusDeletionListener;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;

/**
 * Revokes every Dateiablage grant to a deleted status (ADR 036,
 * ADR 040). Deleting a status needs members.all.manage, which lends
 * files.manage for this step. It runs in the transaction of the
 * deletion: a failure rolls the deletion back.
 */
final readonly class FilesStatusDeletion implements StatusDeletionListener
{
    public function __construct(
        private FilesFacade $files,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function statusDeleted(string $statusId): ?StatusDeletedFailure
    {
        $failure = $this->security->delegate(MembersPermission::AllManage, [FilesPermission::Manage], fn (): ?RevokeAllFailure => $this->files->revokeAll('members.status:'.$statusId));

        return match (true) {
            null === $failure => null,
            $failure instanceof DelegateFailure, RevokeAllFailure::Denied === $failure => StatusDeletedFailure::Denied,
            RevokeAllFailure::Failed === $failure => StatusDeletedFailure::Failed,
        };
    }
}
