<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\DeleteDenied;
use Kcms\Features\Website\Domain\PublicApi\DeleteFailure;
use Kcms\Features\Website\Domain\PublicApi\DeleteRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsitePageReferenceFailure;
use Kcms\Features\Website\Presentation\Api\Models\PagesDeleteResponse;
use Kcms\Features\Website\Presentation\Api\Models\WebsitePageReferenceHydrator;

/**
 * v1/website.pages.delete: deletes a page that is not published.
 */
final readonly class PagesDeleteController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = WebsitePageReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateWebsitePageReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $failure = $this->pages->delete($input->pageId);
        if ($failure instanceof DeleteFailure) {
            $problem = match (true) {
                $failure instanceof DeleteDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof DeleteRefused => match ($failure) {
                    DeleteRefused::UnknownPage => WebsiteModel::unknownPage(),
                    DeleteRefused::IsPublished => WebsiteModel::stillPublished(),
                    DeleteRefused::IsHomepage => WebsiteModel::isHomepage(),
                    DeleteRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PagesDeleteResponse());
    }
}
