<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\CreateDeviceFailure;
use Kcms\Features\Access\Presentation\Api\Models\CreatedDevice;
use Kcms\Features\Access\Presentation\Api\Models\HydrateNewDeviceFailure;
use Kcms\Features\Access\Presentation\Api\Models\NewDeviceHydrator;

/**
 * v1/access.devices.create: adds a device and returns its password, once.
 */
final readonly class DevicesCreateController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = NewDeviceHydrator::hydrate($body);
        if ($input instanceof HydrateNewDeviceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $created = $this->access->createDevice($input->name);
        if ($created instanceof CreateDeviceFailure) {
            $problem = match ($created) {
                CreateDeviceFailure::NotLoggedIn => Problem::unauthorized(),
                CreateDeviceFailure::InvalidName => DevicesModel::invalidName(),
                CreateDeviceFailure::TooManyDevices => DevicesModel::tooMany(),
                CreateDeviceFailure::RandomnessFailed,
                CreateDeviceFailure::DatabaseFailed => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        // The response holds the password, so no cache may keep it.
        return Response::model(new CreatedDevice(DevicesModel::device($created->device), $created->username, $created->password))
            ->withHeader('Cache-Control', 'no-store')
        ;
    }
}
