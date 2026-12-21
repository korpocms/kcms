<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Presentation\Api\Models\TickRequestHydrator;
use Kcms\Features\System\Presentation\Api\Models\TickResponse;

/**
 * v1/system.tick: runs due work, if any, and answers the same either way.
 */
final readonly class TickController implements OperationHandler
{
    public function __construct(private SystemFacade $system) {}

    public function handle(Request $request): Response
    {
        TickRequestHydrator::hydrate($request->jsonObject());
        $this->system->tick();

        return Response::model(new TickResponse());
    }
}
