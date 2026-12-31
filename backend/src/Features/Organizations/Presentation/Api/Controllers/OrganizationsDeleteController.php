<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteOrganizationDenied;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteOrganizationRefused;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteOrganizationUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Presentation\Api\Models\HydrateOrganizationIdReferenceFailure;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationIdReferenceHydrator;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationsDone;

/**
 * v1/organizations.delete: deletes an organization no other one refers to.
 */
final readonly class OrganizationsDeleteController implements OperationHandler
{
    public function __construct(private OrganizationsFacade $organizations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = OrganizationIdReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateOrganizationIdReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->organizations->delete($input->id);
        if (null !== $result) {
            $problem = match (true) {
                $result instanceof DeleteOrganizationDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof DeleteOrganizationRefused => match ($result) {
                    DeleteOrganizationRefused::UnknownOrganization => OrganizationsModel::unknownOrganization(),
                    DeleteOrganizationRefused::StillReferenced => OrganizationsModel::stillReferenced(),
                },
                $result instanceof DeleteOrganizationUnavailable => match ($result) {
                    DeleteOrganizationUnavailable::ReferencesUnavailable,
                    DeleteOrganizationUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new OrganizationsDone());
    }
}
