<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFailed;
use Kcms\Features\Installation\Presentation\Api\Models\HydrateMigrateRequestFailure;
use Kcms\Features\Installation\Presentation\Api\Models\MigrateRequestHydrator;

/**
 * v1/installation.migrate.
 */
final readonly class MigrateController implements OperationHandler
{
    public function __construct(private InstallationFacade $installation) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MigrateRequestHydrator::hydrate($body);
        if ($input instanceof HydrateMigrateRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        try {
            $status = $this->installation->migrate($request->cookie(ClaimCookie::NAME));
        } catch (InstallationFailed $failed) {
            // Transitional (ADR 037): Installation is migrated in a later slice.
            return FailureProblem::of($failed)->toResponse();
        }

        return Response::model(StatusModel::of($status));
    }
}
