<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Packages\Domain\PublicApi\CheckForUpdatesDenied;
use Kcms\Features\Packages\Domain\PublicApi\CheckForUpdatesFailure;
use Kcms\Features\Packages\Domain\PublicApi\CheckForUpdatesRefused;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Presentation\Api\Models\HydrateUpdatesCheckRequestFailure;
use Kcms\Features\Packages\Presentation\Api\Models\PackagesErrorCode;
use Kcms\Features\Packages\Presentation\Api\Models\UpdatesCheckRequestHydrator;

/**
 * v1/packages.updates.check: looks for updates now and answers with the
 * state after it (PRD 003).
 */
final readonly class UpdatesCheckController implements OperationHandler
{
    public function __construct(private PackagesFacade $packages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = UpdatesCheckRequestHydrator::hydrate($body);
        if ($input instanceof HydrateUpdatesCheckRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $updates = $this->packages->checkForUpdates();
        if ($updates instanceof CheckForUpdatesFailure) {
            $problem = match (true) {
                $updates instanceof CheckForUpdatesDenied => Problem::permissionDenied($updates->principalIsAnonymous),
                $updates instanceof CheckForUpdatesRefused => match ($updates) {
                    CheckForUpdatesRefused::Busy => Problem::businessError(PackagesErrorCode::Busy->value, 'Other scheduled work runs right now.'),
                    CheckForUpdatesRefused::CheckFailed, CheckForUpdatesRefused::OverviewUnreadable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(UpdatesOverviewModel::of($updates));
    }
}
