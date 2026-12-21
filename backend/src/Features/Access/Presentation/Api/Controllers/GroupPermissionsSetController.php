<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\GroupPermissionsRejected;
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

        try {
            $permissions = $this->access->setGroupPermissions($change->group, $change->permissions);
        } catch (GroupPermissionsRejected $rejected) {
            // Transitional (ADR 037): Access is migrated in a later slice.
            return Problem::businessError(AccessErrorCode::UnknownPermission->value, $rejected->getMessage())->toResponse();
        }

        return Response::model(GroupPermissionsModel::of($permissions));
    }
}
