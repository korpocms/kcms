<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Organizations\Domain\PublicApi\ColourInput;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\SaveColourDenied;
use Kcms\Features\Organizations\Domain\PublicApi\SaveColourFailure;
use Kcms\Features\Organizations\Domain\PublicApi\SaveColourRefused;
use Kcms\Features\Organizations\Domain\PublicApi\SaveColourUnavailable;
use Kcms\Features\Organizations\Presentation\Api\Models\ColourSaveRequestHydrator;
use Kcms\Features\Organizations\Presentation\Api\Models\HydrateColourSaveRequestFailure;
use Kcms\Features\Organizations\Presentation\Api\Models\SavedColour;

/**
 * v1/organizations.colours.save: creates or changes a colour of the palette.
 */
final readonly class ColoursSaveController implements OperationHandler
{
    public function __construct(private OrganizationsFacade $organizations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ColourSaveRequestHydrator::hydrate($body);
        if ($input instanceof HydrateColourSaveRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->organizations->saveColour($input->id, new ColourInput($input->name, $input->aliases, $input->adjective, $input->invariable, $input->drawing));
        if ($result instanceof SaveColourFailure) {
            $problem = match (true) {
                $result instanceof SaveColourDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SaveColourRefused => match ($result) {
                    SaveColourRefused::UnknownColour => OrganizationsModel::unknownPaletteColour(),
                    // The spec requires a name and an adjective with content.
                    SaveColourRefused::NameMissing => Problem::badRequest('The name must not be blank.'),
                    SaveColourRefused::AdjectiveMissing => Problem::badRequest('The adjective must not be blank.'),
                    SaveColourRefused::NameTaken => OrganizationsModel::nameTaken(),
                    SaveColourRefused::AliasTaken => OrganizationsModel::aliasTaken(),
                    SaveColourRefused::InvalidDrawing => OrganizationsModel::invalidDrawing(),
                },
                $result instanceof SaveColourUnavailable => match ($result) {
                    SaveColourUnavailable::RandomnessFailed,
                    SaveColourUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new SavedColour(OrganizationsModel::colour($result)));
    }
}
