<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFailed;
use Kcms\Features\Installation\Presentation\Api\Models\DatabaseConfigureRequestHydrator;

/**
 * v1/installation.database.configure.
 */
final readonly class DatabaseConfigureController implements OperationHandler
{
    public function __construct(private InstallationFacade $installation) {}

    public function handle(Request $request): Response
    {
        $input = DatabaseConfigureRequestHydrator::hydrate($request->jsonObject());

        try {
            $status = $this->installation->configureDatabase($request->cookie(ClaimCookie::NAME), $input->host, $input->port, $input->name, $input->user, $input->password);
        } catch (InstallationFailed $failed) {
            throw FailureProblem::of($failed);
        }

        return Response::model(StatusModel::of($status));
    }
}
