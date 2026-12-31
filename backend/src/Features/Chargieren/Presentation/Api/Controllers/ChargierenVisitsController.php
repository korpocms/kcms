<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\VisitsDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\VisitsFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\VisitsUnavailable;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenHostReferenceHydrator;
use Kcms\Features\Chargieren\Presentation\Api\Models\HydrateChargierenHostReferenceFailure;

/**
 * v1/chargieren.visits: every Chargiertermin of a host.
 */
final readonly class ChargierenVisitsController implements OperationHandler
{
    public function __construct(private ChargierenFacade $chargieren) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ChargierenHostReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateChargierenHostReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->chargieren->visits($input->hostId);
        if ($result instanceof VisitsFailure) {
            $problem = match (true) {
                $result instanceof VisitsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof VisitsUnavailable => match ($result) {
                    VisitsUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(ChargierenModel::visits($result));
    }
}
