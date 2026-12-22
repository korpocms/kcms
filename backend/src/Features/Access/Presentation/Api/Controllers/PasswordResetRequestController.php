<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\PasswordResetThrottled;
use Kcms\Features\Access\Domain\PublicApi\PasswordResetUnavailable;
use Kcms\Features\Access\Domain\PublicApi\RequestPasswordResetFailure;
use Kcms\Features\Access\Presentation\Api\Models\HydratePasswordResetRequestFailure;
use Kcms\Features\Access\Presentation\Api\Models\PasswordResetRequestHydrator;
use Kcms\Features\Access\Presentation\Api\Models\PasswordResetRequestResponse;

/**
 * v1/access.passwordReset.request: mails a reset link. The answer is the
 * same whether or not the account exists (ADR 030).
 */
final readonly class PasswordResetRequestController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PasswordResetRequestHydrator::hydrate($body);
        if ($input instanceof HydratePasswordResetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $failure = $this->access->requestPasswordReset($input->email, $request->remoteAddress);
        if ($failure instanceof RequestPasswordResetFailure) {
            $problem = match (true) {
                $failure instanceof PasswordResetThrottled => Problem::tooManyRequests($failure->retryAfterSeconds),
                $failure instanceof PasswordResetUnavailable => match ($failure) {
                    PasswordResetUnavailable::MainAddressMissing => PasswordLinkModel::mainAddressMissing(),
                    PasswordResetUnavailable::MailNotConfigured => PasswordLinkModel::mailNotConfigured(),
                    PasswordResetUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PasswordResetRequestResponse());
    }
}
