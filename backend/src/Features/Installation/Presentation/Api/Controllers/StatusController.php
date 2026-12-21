<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Domain\PublicApi\SetupStatusFailure;
use Kcms\Features\Installation\Presentation\Api\Models\HydrateStatusRequestFailure;
use Kcms\Features\Installation\Presentation\Api\Models\StatusRequestHydrator;

/**
 * v1/installation.status.
 */
final readonly class StatusController implements OperationHandler
{
    public function __construct(private InstallationFacade $installation) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = StatusRequestHydrator::hydrate($body);
        if ($input instanceof HydrateStatusRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $status = $this->installation->status($request->cookie(ClaimCookie::NAME));
        if ($status instanceof SetupStatusFailure) {
            return match ($status) {
                SetupStatusFailure::StorageFailed, SetupStatusFailure::RandomnessFailed => Problem::internalError()->toResponse(),
            };
        }

        return Response::model(StatusModel::of($status));
    }
}
