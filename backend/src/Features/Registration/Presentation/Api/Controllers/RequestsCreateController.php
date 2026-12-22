<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Registration\Domain\PublicApi\CreateDenied;
use Kcms\Features\Registration\Domain\PublicApi\CreateFailure;
use Kcms\Features\Registration\Domain\PublicApi\CreateRefused;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Presentation\Api\Models\HydrateRequestCreationFailure;
use Kcms\Features\Registration\Presentation\Api\Models\RequestCreated;
use Kcms\Features\Registration\Presentation\Api\Models\RequestCreationHydrator;

/**
 * v1/registration.requests.create: creates an account and a member from
 * a request, then invites the account.
 */
final readonly class RequestsCreateController implements OperationHandler
{
    public function __construct(private RegistrationFacade $registration) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $decision = RequestCreationHydrator::hydrate($body);
        if ($decision instanceof HydrateRequestCreationFailure) {
            return Problem::fromViolations($decision->violations)->toResponse();
        }

        $invitation = $this->registration->create($decision->id, $decision->memberId, $decision->status?->statusId, $decision->status?->since);
        if ($invitation instanceof CreateFailure) {
            $problem = match (true) {
                $invitation instanceof CreateDenied => Problem::permissionDenied($invitation->principalIsAnonymous),
                $invitation instanceof CreateRefused => match ($invitation) {
                    CreateRefused::UnknownRequest => RequestsModel::unknownRequest(),
                    CreateRefused::EmailTaken => RequestsModel::emailTaken(),
                    CreateRefused::MemberHasAccount => RequestsModel::memberHasAccount(),
                    CreateRefused::StatusRequired => RequestsModel::statusRequired(),
                    CreateRefused::InvalidAccountData,
                    CreateRefused::UnknownMember,
                    CreateRefused::UnknownStatus,
                    CreateRefused::UnknownAccount,
                    CreateRefused::AccountLinked => RequestsModel::creationRefused(),
                    CreateRefused::AccountsUnavailable,
                    CreateRefused::MembersUnavailable,
                    CreateRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }
        $list = RequestsModel::list($this->registration);

        return $list instanceof Problem ? $list->toResponse() : Response::model(new RequestCreated($list->requests, RequestsModel::invitation($invitation)));
    }
}
