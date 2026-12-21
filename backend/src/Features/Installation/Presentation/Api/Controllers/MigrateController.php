<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFailed;
use Kcms\Features\Installation\Presentation\Api\Models\MigrateRequestHydrator;

/**
 * v1/installation.migrate.
 */
final readonly class MigrateController implements OperationHandler
{
    public function __construct(private InstallationFacade $installation) {}

    public function handle(Request $request): Response
    {
        MigrateRequestHydrator::hydrate($request->jsonObject());

        try {
            $status = $this->installation->migrate($request->cookie(ClaimCookie::NAME));
        } catch (InstallationFailed $failed) {
            throw FailureProblem::of($failed);
        }

        return Response::model(StatusModel::of($status));
    }
}
