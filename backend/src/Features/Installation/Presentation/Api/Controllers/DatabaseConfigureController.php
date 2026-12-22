<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Installation\Domain\PublicApi\ConfigureDatabaseFailure;
use Kcms\Features\Installation\Domain\PublicApi\ConfigureDatabaseRefused;
use Kcms\Features\Installation\Domain\PublicApi\DatabaseConnectionFailed;
use Kcms\Features\Installation\Domain\PublicApi\DatabasePrivilegeMissing;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Presentation\Api\Models\DatabaseConfigureRequestHydrator;
use Kcms\Features\Installation\Presentation\Api\Models\HydrateDatabaseConfigureRequestFailure;

/**
 * v1/installation.database.configure.
 */
final readonly class DatabaseConfigureController implements OperationHandler
{
    public function __construct(private InstallationFacade $installation) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DatabaseConfigureRequestHydrator::hydrate($body);
        if ($input instanceof HydrateDatabaseConfigureRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $status = $this->installation->configureDatabase($request->cookie(ClaimCookie::NAME), $input->host, $input->port, $input->name, $input->user, $input->password);
        if ($status instanceof ConfigureDatabaseFailure) {
            $problem = match (true) {
                $status instanceof DatabaseConnectionFailed => FailureProblem::connectionFailed($status->step, $status->serverMessage),
                $status instanceof DatabasePrivilegeMissing => FailureProblem::privilegeMissing($status->step, $status->serverMessage),
                $status instanceof ConfigureDatabaseRefused => match ($status) {
                    ConfigureDatabaseRefused::ClaimMissing => FailureProblem::claimMissing(),
                    ConfigureDatabaseRefused::SetupFinished => FailureProblem::setupFinished(),
                    // The request schema rules out an invalid connection.
                    ConfigureDatabaseRefused::InvalidConnection, ConfigureDatabaseRefused::StorageFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(StatusModel::of($status));
    }
}
