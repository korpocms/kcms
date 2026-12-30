<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteColourDenied;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteColourRefused;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteColourUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Presentation\Api\Models\ColourIdReferenceHydrator;
use Kcms\Features\Organizations\Presentation\Api\Models\HydrateColourIdReferenceFailure;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationsDone;

/**
 * v1/organizations.colours.delete: deletes a colour no organization uses.
 */
final readonly class ColoursDeleteController implements OperationHandler
{
    public function __construct(private OrganizationsFacade $organizations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ColourIdReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateColourIdReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->organizations->deleteColour($input->id);
        if (null !== $result) {
            $problem = match (true) {
                $result instanceof DeleteColourDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof DeleteColourRefused => match ($result) {
                    DeleteColourRefused::UnknownColour => OrganizationsModel::unknownPaletteColour(),
                    DeleteColourRefused::InUse => OrganizationsModel::colourInUse(),
                },
                $result instanceof DeleteColourUnavailable => match ($result) {
                    DeleteColourUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new OrganizationsDone());
    }
}
