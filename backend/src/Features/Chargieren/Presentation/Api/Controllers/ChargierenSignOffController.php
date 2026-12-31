<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\SignOffDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\SignOffFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\SignOffRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\SignOffUnavailable;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenDateIdReferenceHydrator;
use Kcms\Features\Chargieren\Presentation\Api\Models\HydrateChargierenDateIdReferenceFailure;

/**
 * v1/chargieren.signOff: the caller no longer takes part in a Chargiertermin.
 */
final readonly class ChargierenSignOffController implements OperationHandler
{
    public function __construct(private ChargierenFacade $chargieren) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ChargierenDateIdReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateChargierenDateIdReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->chargieren->signOff($input->id);
        if ($result instanceof SignOffFailure) {
            $problem = match (true) {
                $result instanceof SignOffDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SignOffRefused => match ($result) {
                    SignOffRefused::UnknownDate => ChargierenModel::unknownDate(),
                    SignOffRefused::NoMember => ChargierenModel::noMember(),
                },
                $result instanceof SignOffUnavailable => match ($result) {
                    SignOffUnavailable::HostsUnavailable,
                    SignOffUnavailable::MembersUnavailable,
                    SignOffUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(ChargierenModel::date($result));
    }
}
