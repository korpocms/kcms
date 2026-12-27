<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\PhotoVariant;
use Kcms\Features\Members\Presentation\Api\Controllers\AccountSetController;
use Kcms\Features\Members\Presentation\Api\Controllers\AccountsListController;
use Kcms\Features\Members\Presentation\Api\Controllers\AddressConfirmController;
use Kcms\Features\Members\Presentation\Api\Controllers\DatesSaveController;
use Kcms\Features\Members\Presentation\Api\Controllers\DirectoryController;
use Kcms\Features\Members\Presentation\Api\Controllers\EmailConfirmController;
use Kcms\Features\Members\Presentation\Api\Controllers\FieldsGetController;
use Kcms\Features\Members\Presentation\Api\Controllers\FieldsSaveController;
use Kcms\Features\Members\Presentation\Api\Controllers\MembersDeleteController;
use Kcms\Features\Members\Presentation\Api\Controllers\MembersGetController;
use Kcms\Features\Members\Presentation\Api\Controllers\MembersListController;
use Kcms\Features\Members\Presentation\Api\Controllers\MembersSaveController;
use Kcms\Features\Members\Presentation\Api\Controllers\MembersSearchController;
use Kcms\Features\Members\Presentation\Api\Controllers\PhotoGetController;
use Kcms\Features\Members\Presentation\Api\Controllers\PhotoRemoveController;
use Kcms\Features\Members\Presentation\Api\Controllers\PhotoSaveController;
use Kcms\Features\Members\Presentation\Api\Controllers\ProfileGetController;
use Kcms\Features\Members\Presentation\Api\Controllers\ProfileSaveController;
use Kcms\Features\Members\Presentation\Api\Controllers\StatusChangesAddController;
use Kcms\Features\Members\Presentation\Api\Controllers\StatusChangesListController;
use Kcms\Features\Members\Presentation\Api\Controllers\StatusChangesRemoveController;
use Kcms\Features\Members\Presentation\Api\Controllers\StatusChangesUpdateController;
use Kcms\Features\Members\Presentation\Api\Controllers\StatusesDeleteController;
use Kcms\Features\Members\Presentation\Api\Controllers\StatusesListController;
use Kcms\Features\Members\Presentation\Api\Controllers\StatusesReorderController;
use Kcms\Features\Members\Presentation\Api\Controllers\StatusesSaveController;
use Kcms\Features\Members\Presentation\Api\Controllers\TasksListController;

/**
 * The API operations of the Members feature (Presentation/Api/openapi.yaml).
 */
final readonly class MembersApiEntry implements ApiRoutes
{
    public function __construct(private MembersFacade $members) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/members.list', fn (): OperationHandler => new MembersListController($this->members));
        $operations->register('v1/members.directory', fn (): OperationHandler => new DirectoryController($this->members));
        $operations->register('v1/members.search', fn (): OperationHandler => new MembersSearchController($this->members));
        $operations->register('v1/members.dates.save', fn (): OperationHandler => new DatesSaveController($this->members));
        $operations->register('v1/members.get', fn (): OperationHandler => new MembersGetController($this->members));
        $operations->register('v1/members.profile.get', fn (): OperationHandler => new ProfileGetController($this->members));
        $operations->register('v1/members.photo.get', fn (): OperationHandler => new PhotoGetController($this->members, PhotoVariant::Original));
        $operations->register('v1/members.photo.square.get', fn (): OperationHandler => new PhotoGetController($this->members, PhotoVariant::Square));
        $operations->register('v1/members.photo.save', fn (): OperationHandler => new PhotoSaveController($this->members));
        $operations->register('v1/members.photo.remove', fn (): OperationHandler => new PhotoRemoveController($this->members));
        $operations->register('v1/members.profile.save', fn (): OperationHandler => new ProfileSaveController($this->members));
        $operations->register('v1/members.tasks.list', fn (): OperationHandler => new TasksListController($this->members));
        $operations->register('v1/members.address.confirm', fn (): OperationHandler => new AddressConfirmController($this->members));
        $operations->register('v1/members.email.confirm', fn (): OperationHandler => new EmailConfirmController($this->members));
        $operations->register('v1/members.save', fn (): OperationHandler => new MembersSaveController($this->members));
        $operations->register('v1/members.delete', fn (): OperationHandler => new MembersDeleteController($this->members));
        $operations->register('v1/members.statusChanges.add', fn (): OperationHandler => new StatusChangesAddController($this->members));
        $operations->register('v1/members.statusChanges.update', fn (): OperationHandler => new StatusChangesUpdateController($this->members));
        $operations->register('v1/members.statusChanges.remove', fn (): OperationHandler => new StatusChangesRemoveController($this->members));
        $operations->register('v1/members.accounts.list', fn (): OperationHandler => new AccountsListController($this->members));
        $operations->register('v1/members.account.set', fn (): OperationHandler => new AccountSetController($this->members));
        $operations->register('v1/members.statusChanges.list', fn (): OperationHandler => new StatusChangesListController($this->members));
        $operations->register('v1/members.statuses.list', fn (): OperationHandler => new StatusesListController($this->members));
        $operations->register('v1/members.statuses.save', fn (): OperationHandler => new StatusesSaveController($this->members));
        $operations->register('v1/members.statuses.reorder', fn (): OperationHandler => new StatusesReorderController($this->members));
        $operations->register('v1/members.statuses.delete', fn (): OperationHandler => new StatusesDeleteController($this->members));
        $operations->register('v1/members.fields.get', fn (): OperationHandler => new FieldsGetController($this->members));
        $operations->register('v1/members.fields.save', fn (): OperationHandler => new FieldsSaveController($this->members));
    }
}
