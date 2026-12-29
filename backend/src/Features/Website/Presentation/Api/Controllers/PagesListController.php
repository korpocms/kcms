<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\ListDenied;
use Kcms\Features\Website\Domain\PublicApi\ListFailure;
use Kcms\Features\Website\Domain\PublicApi\ListRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydratePagesListRequestFailure;
use Kcms\Features\Website\Presentation\Api\Models\PagesListRequestHydrator;
use Kcms\Features\Website\Presentation\Api\Models\WebsitePageList;

/**
 * v1/website.pages.list: every page with the state of its latest revision.
 */
final readonly class PagesListController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PagesListRequestHydrator::hydrate($body);
        if ($input instanceof HydratePagesListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $pages = $this->pages->list();
        if ($pages instanceof ListFailure) {
            $problem = match (true) {
                $pages instanceof ListDenied => Problem::permissionDenied($pages->principalIsAnonymous),
                $pages instanceof ListRefused => match ($pages) {
                    ListRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new WebsitePageList(array_map(WebsiteModel::entry(...), $pages)));
    }
}
