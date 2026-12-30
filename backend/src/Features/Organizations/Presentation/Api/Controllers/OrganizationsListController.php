<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Organizations\Domain\PublicApi\ListOrganizationsDenied;
use Kcms\Features\Organizations\Domain\PublicApi\ListOrganizationsFailure;
use Kcms\Features\Organizations\Domain\PublicApi\ListOrganizationsUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Presentation\Api\Models\HydrateListRequestFailure;
use Kcms\Features\Organizations\Presentation\Api\Models\ListRequestHydrator;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationList;

/**
 * v1/organizations.list: every organization of the register with its colours.
 */
final readonly class OrganizationsListController implements OperationHandler
{
    public function __construct(private OrganizationsFacade $organizations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->organizations->list();
        if ($result instanceof ListOrganizationsFailure) {
            $problem = match (true) {
                $result instanceof ListOrganizationsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ListOrganizationsUnavailable => match ($result) {
                    ListOrganizationsUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new OrganizationList(array_map(OrganizationsModel::summary(...), $result->organizations)));
    }
}
