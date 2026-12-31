<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\DateDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\DateFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\DateRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\DateUnavailable;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenDateReferenceHydrator;
use Kcms\Features\Chargieren\Presentation\Api\Models\HydrateChargierenDateReferenceFailure;

/**
 * v1/chargieren.get: a Chargiertermin with its participants.
 */
final readonly class ChargierenGetController implements OperationHandler
{
    public function __construct(private ChargierenFacade $chargieren) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ChargierenDateReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateChargierenDateReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->chargieren->date($input->slug);
        if ($result instanceof DateFailure) {
            $problem = match (true) {
                $result instanceof DateDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof DateRefused => match ($result) {
                    DateRefused::UnknownDate => ChargierenModel::unknownDate(),
                },
                $result instanceof DateUnavailable => match ($result) {
                    DateUnavailable::HostsUnavailable,
                    DateUnavailable::MembersUnavailable,
                    DateUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(ChargierenModel::date($result));
    }
}
