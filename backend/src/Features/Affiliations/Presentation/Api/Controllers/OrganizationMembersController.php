<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Domain\PublicApi\MembersOfDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\MembersOfFailure;
use Kcms\Features\Affiliations\Domain\PublicApi\MembersOfUnavailable;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationsOrganizationMembers;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationsOrganizationReferenceHydrator;
use Kcms\Features\Affiliations\Presentation\Api\Models\HydrateAffiliationsOrganizationReferenceFailure;

/**
 * v1/affiliations.organization.members: the members who belong to an
 * organization.
 */
final readonly class OrganizationMembersController implements OperationHandler
{
    public function __construct(private AffiliationsFacade $affiliations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AffiliationsOrganizationReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateAffiliationsOrganizationReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $members = $this->affiliations->membersOf($input->organizationId);
        if ($members instanceof MembersOfFailure) {
            $problem = match (true) {
                $members instanceof MembersOfDenied => Problem::permissionDenied($members->principalIsAnonymous),
                $members instanceof MembersOfUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(new AffiliationsOrganizationMembers(array_map(AffiliationsModel::member(...), $members)));
    }
}
