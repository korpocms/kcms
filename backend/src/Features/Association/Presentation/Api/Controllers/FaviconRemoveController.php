<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Domain\PublicApi\RemoveFaviconDenied;
use Kcms\Features\Association\Domain\PublicApi\RemoveFaviconFailure;
use Kcms\Features\Association\Domain\PublicApi\RemoveFaviconRefused;
use Kcms\Features\Association\Presentation\Api\Models\FaviconRemoveRequestHydrator;
use Kcms\Features\Association\Presentation\Api\Models\HydrateFaviconRemoveRequestFailure;

/**
 * v1/association.favicon.remove: removes the favicon, and answers the
 * settings without it, also when none was set.
 */
final readonly class FaviconRemoveController implements OperationHandler
{
    public function __construct(private AssociationFacade $association) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FaviconRemoveRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFaviconRemoveRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $settings = $this->association->removeFavicon();
        if ($settings instanceof RemoveFaviconFailure) {
            $problem = match (true) {
                $settings instanceof RemoveFaviconDenied => Problem::permissionDenied($settings->principalIsAnonymous),
                $settings instanceof RemoveFaviconRefused => match ($settings) {
                    RemoveFaviconRefused::DatabaseFailed, RemoveFaviconRefused::ConfigurationFailed, RemoveFaviconRefused::StorageFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(SettingsModel::of($settings));
    }
}
