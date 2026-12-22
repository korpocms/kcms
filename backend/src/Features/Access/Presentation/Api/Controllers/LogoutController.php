<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\LogoutFailure;
use Kcms\Features\Access\Presentation\Api\Models\HydrateLogoutRequestFailure;
use Kcms\Features\Access\Presentation\Api\Models\LogoutRequestHydrator;
use Kcms\Features\Access\Presentation\Api\Models\LogoutResponse;

/**
 * v1/access.logout: ends the session and clears the cookie.
 */
final readonly class LogoutController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = LogoutRequestHydrator::hydrate($body);
        if ($input instanceof HydrateLogoutRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        if ($this->access->logout($request->cookie(SessionCookie::NAME)) instanceof LogoutFailure) {
            return Problem::internalError()->toResponse();
        }

        return Response::model(new LogoutResponse())->withCookie(SessionCookie::cleared());
    }
}
