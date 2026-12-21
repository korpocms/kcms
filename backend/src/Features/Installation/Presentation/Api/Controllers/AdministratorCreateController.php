<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFailed;
use Kcms\Features\Installation\Presentation\Api\Models\AdministratorCreateRequestHydrator;

/**
 * v1/installation.administrator.create: finishes the setup and clears the
 * claim cookie.
 */
final readonly class AdministratorCreateController implements OperationHandler
{
    public function __construct(private InstallationFacade $installation) {}

    public function handle(Request $request): Response
    {
        $input = AdministratorCreateRequestHydrator::hydrate($request->jsonObject());

        try {
            $status = $this->installation->createAdministrator($request->cookie(ClaimCookie::NAME), $input->email, $input->displayName, $input->password);
        } catch (InstallationFailed $failed) {
            throw FailureProblem::of($failed);
        }

        return Response::model(StatusModel::of($status))->withCookie(ClaimCookie::cleared());
    }
}
