<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Presentation\Api\Models\SessionGetRequestHydrator;

/**
 * v1/access.session.get: the caller of the request.
 */
final readonly class SessionGetController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        SessionGetRequestHydrator::hydrate($request->jsonObject());

        return Response::model(SessionModel::of($this->access->currentSession()));
    }
}
