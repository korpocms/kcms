<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\GroupPermissionsDenied;
use Kcms\Features\Access\Domain\PublicApi\GroupPermissionsFailure;
use Kcms\Features\Access\Domain\PublicApi\GroupPermissionsUnavailable;
use Kcms\Features\Access\Presentation\Api\Models\GroupReferenceHydrator;
use Kcms\Features\Access\Presentation\Api\Models\HydrateGroupReferenceFailure;

/**
 * v1/access.groupPermissions.get: the permissions a group grants.
 */
final readonly class GroupPermissionsGetController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $group = GroupReferenceHydrator::hydrate($body);
        if ($group instanceof HydrateGroupReferenceFailure) {
            return Problem::fromViolations($group->violations)->toResponse();
        }

        $permissions = $this->access->groupPermissions($group->group);
        if ($permissions instanceof GroupPermissionsFailure) {
            $problem = match (true) {
                $permissions instanceof GroupPermissionsDenied => Problem::permissionDenied($permissions->principalIsAnonymous),
                $permissions instanceof GroupPermissionsUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(GroupPermissionsModel::of($permissions));
    }
}
