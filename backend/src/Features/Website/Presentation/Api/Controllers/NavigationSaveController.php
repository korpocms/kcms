<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\SaveNavigationDenied;
use Kcms\Features\Website\Domain\PublicApi\SaveNavigationFailure;
use Kcms\Features\Website\Domain\PublicApi\SaveNavigationInvalid;
use Kcms\Features\Website\Domain\PublicApi\SaveNavigationRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsiteNavigationFailure;
use Kcms\Features\Website\Presentation\Api\Models\NavigationSaveResponse;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteNavigationHydrator;

/**
 * v1/website.navigation.save: replaces the navigation.
 */
final readonly class NavigationSaveController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = WebsiteNavigationHydrator::hydrate($body);
        if ($input instanceof HydrateWebsiteNavigationFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $failure = $this->pages->saveNavigation(SiteModel::entries($input));
        if ($failure instanceof SaveNavigationFailure) {
            $problem = match (true) {
                $failure instanceof SaveNavigationDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof SaveNavigationInvalid => Problem::fromViolations(array_map(SiteModel::violation(...), $failure->problems)),
                $failure instanceof SaveNavigationRefused => match ($failure) {
                    SaveNavigationRefused::UnknownPage => WebsiteModel::unknownPage(),
                    SaveNavigationRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new NavigationSaveResponse());
    }
}
