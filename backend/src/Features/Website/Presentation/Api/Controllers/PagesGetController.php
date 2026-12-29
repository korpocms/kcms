<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\PageDenied;
use Kcms\Features\Website\Domain\PublicApi\PageFailure;
use Kcms\Features\Website\Domain\PublicApi\PageRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsitePageReferenceFailure;
use Kcms\Features\Website\Presentation\Api\Models\WebsitePageReferenceHydrator;

/**
 * v1/website.pages.get: a page with its latest revision, to edit.
 */
final readonly class PagesGetController implements OperationHandler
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

        $page = $this->pages->page($input->pageId);
        if ($page instanceof PageFailure) {
            $problem = match (true) {
                $page instanceof PageDenied => Problem::permissionDenied($page->principalIsAnonymous),
                $page instanceof PageRefused => match ($page) {
                    PageRefused::UnknownPage => WebsiteModel::unknownPage(),
                    PageRefused::ContentUnreadable, PageRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(WebsiteModel::page($page));
    }
}
