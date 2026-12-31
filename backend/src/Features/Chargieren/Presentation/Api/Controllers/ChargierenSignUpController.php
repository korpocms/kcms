<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\SignUpDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\SignUpFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\SignUpRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\SignUpUnavailable;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenDateIdReferenceHydrator;
use Kcms\Features\Chargieren\Presentation\Api\Models\HydrateChargierenDateIdReferenceFailure;

/**
 * v1/chargieren.signUp: the caller takes part in a Chargiertermin.
 */
final readonly class ChargierenSignUpController implements OperationHandler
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

        $result = $this->chargieren->signUp($input->id);
        if ($result instanceof SignUpFailure) {
            $problem = match (true) {
                $result instanceof SignUpDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SignUpRefused => match ($result) {
                    SignUpRefused::UnknownDate => ChargierenModel::unknownDate(),
                    SignUpRefused::NoMember => ChargierenModel::noMember(),
                    SignUpRefused::Cancelled => ChargierenModel::cancelled(),
                },
                $result instanceof SignUpUnavailable => match ($result) {
                    SignUpUnavailable::HostsUnavailable,
                    SignUpUnavailable::MembersUnavailable,
                    SignUpUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(ChargierenModel::date($result));
    }
}
