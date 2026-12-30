<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Organizations\Domain\PublicApi\ColoursDenied;
use Kcms\Features\Organizations\Domain\PublicApi\ColoursFailure;
use Kcms\Features\Organizations\Domain\PublicApi\ColoursUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Presentation\Api\Models\ColourList;
use Kcms\Features\Organizations\Presentation\Api\Models\ColoursListRequestHydrator;
use Kcms\Features\Organizations\Presentation\Api\Models\HydrateColoursListRequestFailure;

/**
 * v1/organizations.colours.list: every colour of the palette.
 */
final readonly class ColoursListController implements OperationHandler
{
    public function __construct(private OrganizationsFacade $organizations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ColoursListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateColoursListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->organizations->colours();
        if ($result instanceof ColoursFailure) {
            $problem = match (true) {
                $result instanceof ColoursDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ColoursUnavailable => match ($result) {
                    ColoursUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new ColourList(array_map(OrganizationsModel::colour(...), $result->colours)));
    }
}
