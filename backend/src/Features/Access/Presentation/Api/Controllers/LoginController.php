<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\LoginFailed;
use Kcms\Features\Access\Domain\PublicApi\LoginFailure;
use Kcms\Features\Access\Domain\PublicApi\LoginThrottled;
use Kcms\Features\Access\Presentation\Api\Models\AccessErrorCode;
use Kcms\Features\Access\Presentation\Api\Models\HydrateLoginRequestFailure;
use Kcms\Features\Access\Presentation\Api\Models\LoginRequestHydrator;

/**
 * v1/access.login. Wrong credentials are a business error (422) with the
 * code InvalidCredentials, not 401: 401 means that an operation needs a
 * session (ADR 032), and this one cannot have one yet. The answer is the
 * same whether or not the account exists.
 */
final readonly class LoginController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = LoginRequestHydrator::hydrate($body);
        if ($input instanceof HydrateLoginRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->access->login($input->email, $input->password, $request->cookie(SessionCookie::NAME), $request->remoteAddress);
        if ($result instanceof LoginFailure) {
            $problem = match (true) {
                $result instanceof LoginThrottled => Problem::tooManyRequests($result->retryAfterSeconds),
                $result instanceof LoginFailed => match ($result) {
                    LoginFailed::InvalidCredentials => Problem::businessError(AccessErrorCode::InvalidCredentials->value, 'The e-mail address or the password is wrong.'),
                    LoginFailed::CorruptUserId, LoginFailed::RandomnessFailed, LoginFailed::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(SessionModel::of($result->session))->withCookie(SessionCookie::carrying($result->sessionToken));
    }
}
