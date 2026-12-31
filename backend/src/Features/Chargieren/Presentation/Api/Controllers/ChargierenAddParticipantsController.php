<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Chargieren\Domain\PublicApi\AddParticipantsDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\AddParticipantsFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\AddParticipantsRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\AddParticipantsUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenParticipantsInputHydrator;
use Kcms\Features\Chargieren\Presentation\Api\Models\HydrateChargierenParticipantsInputFailure;

/**
 * v1/chargieren.addParticipants: adds members to a Chargiertermin.
 */
final readonly class ChargierenAddParticipantsController implements OperationHandler
{
    public function __construct(private ChargierenFacade $chargieren) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ChargierenParticipantsInputHydrator::hydrate($body);
        if ($input instanceof HydrateChargierenParticipantsInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->chargieren->addParticipants($input->id, $input->memberIds);
        if ($result instanceof AddParticipantsFailure) {
            $problem = match (true) {
                $result instanceof AddParticipantsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof AddParticipantsRefused => match ($result) {
                    AddParticipantsRefused::UnknownDate => ChargierenModel::unknownDate(),
                    AddParticipantsRefused::UnknownMember => ChargierenModel::unknownMember(),
                    AddParticipantsRefused::Cancelled => ChargierenModel::cancelled(),
                },
                $result instanceof AddParticipantsUnavailable => match ($result) {
                    AddParticipantsUnavailable::HostsUnavailable,
                    AddParticipantsUnavailable::MembersUnavailable,
                    AddParticipantsUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(ChargierenModel::date($result));
    }
}
