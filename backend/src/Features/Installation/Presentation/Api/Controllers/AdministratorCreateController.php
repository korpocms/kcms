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
use Kcms\Features\Installation\Presentation\Api\Models\AdministratorCreateRequestHydrator;
use Kcms\Features\Installation\Presentation\Api\Models\HydrateAdministratorCreateRequestFailure;

/**
 * v1/installation.administrator.create: finishes the setup and clears the
 * claim cookie.
 */
final readonly class AdministratorCreateController implements OperationHandler
{
    public function __construct(private InstallationFacade $installation) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AdministratorCreateRequestHydrator::hydrate($body);
        if ($input instanceof HydrateAdministratorCreateRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        try {
            $status = $this->installation->createAdministrator($request->cookie(ClaimCookie::NAME), $input->email, $input->displayName, $input->password);
        } catch (InstallationFailed $failed) {
            // Transitional (ADR 037): Installation is migrated in a later slice.
            return FailureProblem::of($failed)->toResponse();
        }

        return Response::model(StatusModel::of($status))->withCookie(ClaimCookie::cleared());
    }
}
