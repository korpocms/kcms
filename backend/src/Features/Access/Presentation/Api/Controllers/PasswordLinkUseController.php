<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\UsePasswordLinkFailure;
use Kcms\Features\Access\Presentation\Api\Models\AccessErrorCode;
use Kcms\Features\Access\Presentation\Api\Models\HydratePasswordLinkUseFailure;
use Kcms\Features\Access\Presentation\Api\Models\PasswordLinkUseHydrator;

/**
 * v1/access.passwordLink.use: sets the password with a link and starts a
 * session, which it sets in the session cookie like v1/access.login.
 */
final readonly class PasswordLinkUseController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PasswordLinkUseHydrator::hydrate($body);
        if ($input instanceof HydratePasswordLinkUseFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->access->usePasswordLink($input->token, $input->password, $request->cookie(SessionCookie::NAME));
        if ($result instanceof UsePasswordLinkFailure) {
            $problem = match ($result) {
                UsePasswordLinkFailure::InvalidLink => PasswordLinkModel::invalid(),
                UsePasswordLinkFailure::PasswordTooShort => Problem::businessError(AccessErrorCode::PasswordRejected->value, 'The password is shorter than 12 characters.'),
                UsePasswordLinkFailure::PasswordTooLong => Problem::businessError(AccessErrorCode::PasswordRejected->value, 'The password is longer than 128 characters.'),
                UsePasswordLinkFailure::CorruptRecord,
                UsePasswordLinkFailure::CorruptUserId,
                UsePasswordLinkFailure::RandomnessFailed,
                UsePasswordLinkFailure::DatabaseFailed => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(SessionModel::of($result->session))->withCookie(SessionCookie::carrying($result->sessionToken));
    }
}
