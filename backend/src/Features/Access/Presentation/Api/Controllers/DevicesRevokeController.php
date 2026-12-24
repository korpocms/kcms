<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\RevokeDeviceFailure;
use Kcms\Features\Access\Presentation\Api\Models\DeviceReferenceHydrator;
use Kcms\Features\Access\Presentation\Api\Models\HydrateDeviceReferenceFailure;

/**
 * v1/access.devices.revoke: ends the access of one of the caller's devices.
 */
final readonly class DevicesRevokeController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DeviceReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateDeviceReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $refused = $this->access->revokeDevice($input->id);
        if (null !== $refused) {
            $problem = match ($refused) {
                RevokeDeviceFailure::NotLoggedIn => Problem::unauthorized(),
                RevokeDeviceFailure::UnknownDevice => DevicesModel::unknown(),
                RevokeDeviceFailure::DatabaseFailed => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return DevicesModel::list($this->access);
    }
}
