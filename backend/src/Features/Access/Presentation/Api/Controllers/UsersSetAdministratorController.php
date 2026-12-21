<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccountChangeRejected;
use Kcms\Features\Access\Presentation\Api\Models\AdministratorChangeHydrator;
use Kcms\Features\Access\Presentation\Api\Models\HydrateAdministratorChangeFailure;

/**
 * v1/access.users.setAdministrator: grants or revokes administration.
 */
final readonly class UsersSetAdministratorController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $change = AdministratorChangeHydrator::hydrate($body);
        if ($change instanceof HydrateAdministratorChangeFailure) {
            return Problem::fromViolations($change->violations)->toResponse();
        }

        try {
            $this->access->setAdministrator($change->id, $change->administrator);
        } catch (AccountChangeRejected $rejected) {
            // Transitional (ADR 037): Access is migrated in a later slice.
            return UsersModel::problem($rejected)->toResponse();
        }

        return Response::model(UsersModel::list($this->access));
    }
}
