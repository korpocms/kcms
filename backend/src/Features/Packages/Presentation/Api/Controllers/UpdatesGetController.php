<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Domain\PublicApi\UpdatesDenied;
use Kcms\Features\Packages\Domain\PublicApi\UpdatesFailure;
use Kcms\Features\Packages\Domain\PublicApi\UpdatesUnreadable;
use Kcms\Features\Packages\Presentation\Api\Models\HydrateUpdatesGetRequestFailure;
use Kcms\Features\Packages\Presentation\Api\Models\UpdatesGetRequestHydrator;

/**
 * v1/packages.updates.get: the state of the updates (PRD 003).
 */
final readonly class UpdatesGetController implements OperationHandler
{
    public function __construct(private PackagesFacade $packages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = UpdatesGetRequestHydrator::hydrate($body);
        if ($input instanceof HydrateUpdatesGetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $updates = $this->packages->updates();
        if ($updates instanceof UpdatesFailure) {
            $problem = match (true) {
                $updates instanceof UpdatesDenied => Problem::permissionDenied($updates->principalIsAnonymous),
                $updates instanceof UpdatesUnreadable => match ($updates) {
                    UpdatesUnreadable::ModeUnreadable, UpdatesUnreadable::SourcesUnreadable, UpdatesUnreadable::UpdatesUnreadable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(UpdatesOverviewModel::of($updates));
    }
}
