<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\System\Domain\PublicApi\SaveWorkerLimitDenied;
use Kcms\Features\System\Domain\PublicApi\SaveWorkerLimitFailure;
use Kcms\Features\System\Domain\PublicApi\SaveWorkerLimitRefused;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Presentation\Api\Models\HydrateWorkerLimitSettingFailure;
use Kcms\Features\System\Presentation\Api\Models\WorkerLimitSetting;
use Kcms\Features\System\Presentation\Api\Models\WorkerLimitSettingHydrator;

/**
 * v1/system.health.workerLimit.save: sets or removes the worker limit
 * of the health checks (ADR 045).
 */
final readonly class WorkerLimitSaveController implements OperationHandler
{
    public function __construct(private SystemFacade $system) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = WorkerLimitSettingHydrator::hydrate($body);
        if ($input instanceof HydrateWorkerLimitSettingFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $failure = $this->system->saveWorkerLimit($input->workerLimit);
        if ($failure instanceof SaveWorkerLimitFailure) {
            $problem = match (true) {
                $failure instanceof SaveWorkerLimitDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof SaveWorkerLimitRefused => match ($failure) {
                    SaveWorkerLimitRefused::WorkerLimitInvalid => Problem::fromViolations([new RequestViolation('/workerLimit', 'must lie from 1 to 64')]),
                    SaveWorkerLimitRefused::StorageFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new WorkerLimitSetting($input->workerLimit));
    }
}
