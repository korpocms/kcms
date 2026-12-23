<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Presentation\Api\Controllers\DevicesCreateController;
use Kcms\Features\Access\Presentation\Api\Controllers\DevicesListController;
use Kcms\Features\Access\Presentation\Api\Controllers\DevicesRevokeController;
use Kcms\Features\Access\Presentation\Api\Controllers\GroupPermissionsGetController;
use Kcms\Features\Access\Presentation\Api\Controllers\GroupPermissionsSetController;
use Kcms\Features\Access\Presentation\Api\Controllers\LoginController;
use Kcms\Features\Access\Presentation\Api\Controllers\LogoutController;
use Kcms\Features\Access\Presentation\Api\Controllers\PasswordLinkInspectController;
use Kcms\Features\Access\Presentation\Api\Controllers\PasswordLinksIssueController;
use Kcms\Features\Access\Presentation\Api\Controllers\PasswordLinkUseController;
use Kcms\Features\Access\Presentation\Api\Controllers\PasswordResetRequestController;
use Kcms\Features\Access\Presentation\Api\Controllers\SessionCookie;
use Kcms\Features\Access\Presentation\Api\Controllers\SessionGetController;
use Kcms\Features\Access\Presentation\Api\Controllers\UsersListController;
use Kcms\Features\Access\Presentation\Api\Controllers\UsersSendInvitationController;
use Kcms\Features\Access\Presentation\Api\Controllers\UsersSetAdministratorController;
use Kcms\Features\Access\Presentation\Api\Controllers\UsersSetBlockedController;

/**
 * The API operations of the Access feature (Presentation/Api/openapi.yaml).
 */
final readonly class AccessApiEntry implements ApiRoutes
{
    /**
     * The cookie that carries the session token. App/Composition reads it
     * to resolve the request's principal.
     */
    public const string SESSION_COOKIE = SessionCookie::NAME;

    public function __construct(private AccessFacade $access) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/access.login', fn (): OperationHandler => new LoginController($this->access));
        $operations->register('v1/access.logout', fn (): OperationHandler => new LogoutController($this->access));
        $operations->register('v1/access.session.get', fn (): OperationHandler => new SessionGetController($this->access));
        $operations->register('v1/access.users.list', fn (): OperationHandler => new UsersListController($this->access));
        $operations->register('v1/access.users.setAdministrator', fn (): OperationHandler => new UsersSetAdministratorController($this->access));
        $operations->register('v1/access.users.setBlocked', fn (): OperationHandler => new UsersSetBlockedController($this->access));
        $operations->register('v1/access.users.sendInvitation', fn (): OperationHandler => new UsersSendInvitationController($this->access));
        $operations->register('v1/access.passwordLinks.issue', fn (): OperationHandler => new PasswordLinksIssueController($this->access));
        $operations->register('v1/access.passwordReset.request', fn (): OperationHandler => new PasswordResetRequestController($this->access));
        $operations->register('v1/access.passwordLink.inspect', fn (): OperationHandler => new PasswordLinkInspectController($this->access));
        $operations->register('v1/access.passwordLink.use', fn (): OperationHandler => new PasswordLinkUseController($this->access));
        $operations->register('v1/access.groupPermissions.get', fn (): OperationHandler => new GroupPermissionsGetController($this->access));
        $operations->register('v1/access.groupPermissions.set', fn (): OperationHandler => new GroupPermissionsSetController($this->access));
        $operations->register('v1/access.devices.list', fn (): OperationHandler => new DevicesListController($this->access));
        $operations->register('v1/access.devices.create', fn (): OperationHandler => new DevicesCreateController($this->access));
        $operations->register('v1/access.devices.revoke', fn (): OperationHandler => new DevicesRevokeController($this->access));
    }
}
