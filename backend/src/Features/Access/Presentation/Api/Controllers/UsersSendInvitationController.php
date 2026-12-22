<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\InvitationStatus;
use Kcms\Features\Access\Domain\PublicApi\SendInvitationDenied;
use Kcms\Features\Access\Domain\PublicApi\SendInvitationFailure;
use Kcms\Features\Access\Domain\PublicApi\SendInvitationRefused;
use Kcms\Features\Access\Presentation\Api\Models\AccessErrorCode;
use Kcms\Features\Access\Presentation\Api\Models\HydrateInvitationRequestFailure;
use Kcms\Features\Access\Presentation\Api\Models\Invitation;
use Kcms\Features\Access\Presentation\Api\Models\InvitationRequestHydrator;
use Kcms\Features\Access\Presentation\Api\Models\InvitationResult;

/**
 * v1/access.users.sendInvitation: mails an account without a password a
 * new activation link.
 */
final readonly class UsersSendInvitationController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = InvitationRequestHydrator::hydrate($body);
        if ($input instanceof HydrateInvitationRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $outcome = $this->access->sendInvitation($input->userId);
        if ($outcome instanceof SendInvitationFailure) {
            $problem = match (true) {
                $outcome instanceof SendInvitationDenied => Problem::permissionDenied($outcome->principalIsAnonymous),
                $outcome instanceof SendInvitationRefused => match ($outcome) {
                    SendInvitationRefused::UnknownUser => UsersModel::unknownUser(),
                    SendInvitationRefused::HasPassword => Problem::businessError(AccessErrorCode::AccountHasPassword->value, 'The account has a password already.'),
                    SendInvitationRefused::Blocked => Problem::businessError(AccessErrorCode::AccountBlocked->value, 'The account is blocked.'),
                    SendInvitationRefused::RandomnessFailed,
                    SendInvitationRefused::ConfigurationFailed,
                    SendInvitationRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new InvitationResult(new Invitation(
            match ($outcome->status) {
                InvitationStatus::Sent => 'sent',
                InvitationStatus::Failed => 'failed',
                InvitationStatus::Unavailable => 'unavailable',
            },
            null === $outcome->problem ? null : PasswordLinkModel::mailProblem($outcome->problem),
            $outcome->url,
            null === $outcome->expiresAt ? null : PasswordLinkModel::time($outcome->expiresAt),
        )));
    }
}
