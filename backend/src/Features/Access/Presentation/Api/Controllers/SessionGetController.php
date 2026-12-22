<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\CurrentSessionFailure;
use Kcms\Features\Access\Presentation\Api\Models\HydrateSessionGetRequestFailure;
use Kcms\Features\Access\Presentation\Api\Models\SessionGetRequestHydrator;

/**
 * v1/access.session.get: the caller of the request.
 */
final readonly class SessionGetController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = SessionGetRequestHydrator::hydrate($body);
        if ($input instanceof HydrateSessionGetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $session = $this->access->currentSession();
        if ($session instanceof CurrentSessionFailure) {
            return Problem::internalError()->toResponse();
        }

        return Response::model(SessionModel::of($session));
    }
}
