<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\PermissionsNotGrantable;
use Kcms\Features\Access\Domain\PublicApi\SetGroupPermissionsDenied;
use Kcms\Features\Access\Domain\PublicApi\SetGroupPermissionsFailure;
use Kcms\Features\Access\Domain\PublicApi\SetGroupPermissionsRefused;
use Kcms\Features\Access\Presentation\Api\Models\AccessErrorCode;
use Kcms\Features\Access\Presentation\Api\Models\GroupPermissionsChangeHydrator;
use Kcms\Features\Access\Presentation\Api\Models\HydrateGroupPermissionsChangeFailure;

/**
 * v1/access.groupPermissions.set: replaces the permissions a group grants.
 */
final readonly class GroupPermissionsSetController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $change = GroupPermissionsChangeHydrator::hydrate($body);
        if ($change instanceof HydrateGroupPermissionsChangeFailure) {
            return Problem::fromViolations($change->violations)->toResponse();
        }

        $permissions = $this->access->setGroupPermissions($change->group, $change->permissions);
        if ($permissions instanceof SetGroupPermissionsFailure) {
            $problem = match (true) {
                $permissions instanceof SetGroupPermissionsDenied => Problem::permissionDenied($permissions->principalIsAnonymous),
                $permissions instanceof PermissionsNotGrantable => Problem::businessError(AccessErrorCode::UnknownPermission->value, 'A group cannot be granted '.implode(', ', $permissions->names).'.'),
                $permissions instanceof SetGroupPermissionsRefused => match ($permissions) {
                    SetGroupPermissionsRefused::MalformedGroupReference => Problem::businessError(AccessErrorCode::UnknownPermission->value, "{$change->group} is not a group reference."),
                    SetGroupPermissionsRefused::Locked => Problem::businessError(AccessErrorCode::GroupLocked->value, "The permissions of {$change->group} can no longer be changed."),
                    SetGroupPermissionsRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(GroupPermissionsModel::of($permissions));
    }
}
