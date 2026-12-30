<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationDenied;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationFailure;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationRefused;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationUnavailable;
use Kcms\Features\Organizations\Presentation\Api\Models\HydrateOrganizationReferenceFailure;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationPage;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationReferenceHydrator;

/**
 * v1/organizations.get: the page of an organization, with its contact
 * details for a caller who may see them.
 */
final readonly class OrganizationsGetController implements OperationHandler
{
    public function __construct(private OrganizationsFacade $organizations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = OrganizationReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateOrganizationReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->organizations->organization($input->slug);
        if ($result instanceof OrganizationFailure) {
            $problem = match (true) {
                $result instanceof OrganizationDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof OrganizationRefused => match ($result) {
                    OrganizationRefused::UnknownOrganization => OrganizationsModel::unknownOrganization(),
                },
                $result instanceof OrganizationUnavailable => match ($result) {
                    OrganizationUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new OrganizationPage(OrganizationsModel::organization($result)));
    }
}
