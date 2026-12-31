<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Packages\Domain\PublicApi\InstallUpdateDenied;
use Kcms\Features\Packages\Domain\PublicApi\InstallUpdateFailure;
use Kcms\Features\Packages\Domain\PublicApi\InstallUpdateRefused;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Presentation\Api\Models\HydrateUpdateInstallFailure;
use Kcms\Features\Packages\Presentation\Api\Models\PackagesErrorCode;
use Kcms\Features\Packages\Presentation\Api\Models\UpdateInstallHydrator;
use Kcms\Features\Packages\Presentation\Api\Models\UpdatesInstallResponse;

/**
 * v1/packages.updates.install: requests an update and starts it (PRD 003).
 */
final readonly class UpdatesInstallController implements OperationHandler
{
    public function __construct(private PackagesFacade $packages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = UpdateInstallHydrator::hydrate($body);
        if ($input instanceof HydrateUpdateInstallFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $failure = $this->packages->installUpdate($input->updateId);
        if ($failure instanceof InstallUpdateFailure) {
            $problem = match (true) {
                $failure instanceof InstallUpdateDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof InstallUpdateRefused => match ($failure) {
                    InstallUpdateRefused::Superseded => Problem::businessError(PackagesErrorCode::Superseded->value, 'It is not the update to install.'),
                    InstallUpdateRefused::AlreadyRunning => Problem::businessError(PackagesErrorCode::AlreadyRunning->value, 'An update is requested or under way.'),
                    InstallUpdateRefused::Unsuitable => Problem::businessError(PackagesErrorCode::Unsuitable->value, 'This server does not run the PHP version the update needs.'),
                    InstallUpdateRefused::UpdatesUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new UpdatesInstallResponse());
    }
}
