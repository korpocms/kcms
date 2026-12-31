<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\RemoveParticipantDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\RemoveParticipantFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\RemoveParticipantRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\RemoveParticipantUnavailable;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenParticipantReferenceHydrator;
use Kcms\Features\Chargieren\Presentation\Api\Models\HydrateChargierenParticipantReferenceFailure;

/**
 * v1/chargieren.removeParticipant: removes a member from a Chargiertermin.
 */
final readonly class ChargierenRemoveParticipantController implements OperationHandler
{
    public function __construct(private ChargierenFacade $chargieren) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ChargierenParticipantReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateChargierenParticipantReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->chargieren->removeParticipant($input->id, $input->memberId);
        if ($result instanceof RemoveParticipantFailure) {
            $problem = match (true) {
                $result instanceof RemoveParticipantDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof RemoveParticipantRefused => match ($result) {
                    RemoveParticipantRefused::UnknownDate => ChargierenModel::unknownDate(),
                },
                $result instanceof RemoveParticipantUnavailable => match ($result) {
                    RemoveParticipantUnavailable::HostsUnavailable,
                    RemoveParticipantUnavailable::MembersUnavailable,
                    RemoveParticipantUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(ChargierenModel::date($result));
    }
}
