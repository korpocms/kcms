<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Organizations\Domain\PublicApi\ContactDetailsView;
use Kcms\Features\Organizations\Domain\PublicApi\FoundingDateView;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationColoursInput;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationInput;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\SaveOrganizationDenied;
use Kcms\Features\Organizations\Domain\PublicApi\SaveOrganizationFailure;
use Kcms\Features\Organizations\Domain\PublicApi\SaveOrganizationRefused;
use Kcms\Features\Organizations\Domain\PublicApi\SaveOrganizationUnavailable;
use Kcms\Features\Organizations\Presentation\Api\Models\HydrateOrganizationSaveRequestFailure;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationPage;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSaveRequestHydrator;

/**
 * v1/organizations.save: creates or changes an organization.
 */
final readonly class OrganizationsSaveController implements OperationHandler
{
    public function __construct(private OrganizationsFacade $organizations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = OrganizationSaveRequestHydrator::hydrate($body);
        if ($input instanceof HydrateOrganizationSaveRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $organization = $input->organization;
        $founded = $organization->founded;
        $colours = $organization->colours;

        $result = $this->organizations->save($input->id, new OrganizationInput(
            $organization->name,
            $organization->abbreviation,
            $organization->type,
            $organization->umbrella,
            $organization->umbrellaNumber,
            $organization->city,
            new ContactDetailsView($organization->addressExtra, $organization->street, $organization->postalCode, $organization->locality, $organization->phone, $organization->email),
            $organization->website,
            null === $founded ? null : new FoundingDateView($founded->year, $founded->month, $founded->day),
            $organization->motto,
            $organization->colourVerse,
            $organization->anthem,
            $organization->foxVerse,
            $organization->status,
            $organization->motherId,
            $organization->mergedIntoId,
            null === $colours ? null : new OrganizationColoursInput($colours->stripes, $colours->groundId, $colours->percussionTopId, $colours->percussionBottomId),
        ));
        if ($result instanceof SaveOrganizationFailure) {
            $problem = match (true) {
                $result instanceof SaveOrganizationDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SaveOrganizationRefused => match ($result) {
                    SaveOrganizationRefused::UnknownOrganization => OrganizationsModel::unknownOrganization(),
                    // The spec requires a name and a city with content and names every status.
                    SaveOrganizationRefused::NameMissing => Problem::badRequest('The name must not be blank.'),
                    SaveOrganizationRefused::CityMissing => Problem::badRequest('The city must not be blank.'),
                    SaveOrganizationRefused::InvalidStatus => Problem::badRequest('The status is unknown.'),
                    SaveOrganizationRefused::InvalidFoundingDate => OrganizationsModel::invalidFoundingDate(),
                    SaveOrganizationRefused::InvalidColours => OrganizationsModel::invalidColours(),
                    SaveOrganizationRefused::UnknownColour => OrganizationsModel::unknownColour(),
                    SaveOrganizationRefused::MotherCycle => OrganizationsModel::motherCycle(),
                    SaveOrganizationRefused::InvalidMergedInto => OrganizationsModel::invalidMergedInto(),
                },
                $result instanceof SaveOrganizationUnavailable => match ($result) {
                    SaveOrganizationUnavailable::RandomnessFailed,
                    SaveOrganizationUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new OrganizationPage(OrganizationsModel::organization($result)));
    }
}
