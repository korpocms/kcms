<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\NavigationDenied;
use Kcms\Features\Website\Domain\PublicApi\NavigationFailure;
use Kcms\Features\Website\Domain\PublicApi\NavigationRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateNavigationGetRequestFailure;
use Kcms\Features\Website\Presentation\Api\Models\NavigationGetRequestHydrator;

/**
 * v1/website.navigation.get: the navigation with every entry, to edit.
 */
final readonly class NavigationGetController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = NavigationGetRequestHydrator::hydrate($body);
        if ($input instanceof HydrateNavigationGetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $entries = $this->pages->navigation();
        if ($entries instanceof NavigationFailure) {
            $problem = match (true) {
                $entries instanceof NavigationDenied => Problem::permissionDenied($entries->principalIsAnonymous),
                $entries instanceof NavigationRefused => match ($entries) {
                    NavigationRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(SiteModel::navigation($entries));
    }
}
