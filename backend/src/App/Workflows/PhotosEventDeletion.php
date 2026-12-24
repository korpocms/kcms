<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Events\Domain\Extensions\EventDeletedFailure;
use Kcms\Features\Events\Domain\Extensions\EventDeletionListener;
use Kcms\Features\Events\Domain\PublicApi\EventsPermission;
use Kcms\Features\Photos\Domain\PublicApi\ForgetEventDenied;
use Kcms\Features\Photos\Domain\PublicApi\ForgetEventFailure;
use Kcms\Features\Photos\Domain\PublicApi\ForgetEventRefused;
use Kcms\Features\Photos\Domain\PublicApi\PhotosFacade;
use Kcms\Features\Photos\Domain\PublicApi\PhotosPermission;

/**
 * Deletes the photos of a deleted event (ADR 048). Deleting an event
 * needs events.manage, which lends photos.all.manage for this step.
 */
final readonly class PhotosEventDeletion implements EventDeletionListener
{
    public function __construct(
        private PhotosFacade $photos,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function eventDeleted(string $eventRef): ?EventDeletedFailure
    {
        $failure = $this->security->delegate(EventsPermission::Manage, [PhotosPermission::AllManage], fn (): ?ForgetEventFailure => $this->photos->forgetEvent($eventRef));

        return match (true) {
            null === $failure => null,
            $failure instanceof DelegateFailure, $failure instanceof ForgetEventDenied => EventDeletedFailure::Denied,
            $failure instanceof ForgetEventRefused => EventDeletedFailure::Failed,
        };
    }
}
