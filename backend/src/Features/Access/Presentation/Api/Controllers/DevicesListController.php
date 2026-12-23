<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Presentation\Api\Models\DevicesListRequestHydrator;
use Kcms\Features\Access\Presentation\Api\Models\HydrateDevicesListRequestFailure;

/**
 * v1/access.devices.list: the caller's devices.
 */
final readonly class DevicesListController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DevicesListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateDevicesListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        return DevicesModel::list($this->access);
    }
}
