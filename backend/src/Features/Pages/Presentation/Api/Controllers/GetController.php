<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Pages\Domain\PublicApi\PageDenied;
use Kcms\Features\Pages\Domain\PublicApi\PageFailure;
use Kcms\Features\Pages\Domain\PublicApi\PageRefused;
use Kcms\Features\Pages\Domain\PublicApi\PagesFacade;
use Kcms\Features\Pages\Presentation\Api\Models\HydratePagesPageReferenceFailure;
use Kcms\Features\Pages\Presentation\Api\Models\PagesPageReferenceHydrator;

/**
 * v1/pages.get: a page with its latest revision, to edit.
 */
final readonly class GetController implements OperationHandler
{
    public function __construct(private PagesFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PagesPageReferenceHydrator::hydrate($body);
        if ($input instanceof HydratePagesPageReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $page = $this->pages->page($input->pageId);
        if ($page instanceof PageFailure) {
            $problem = match (true) {
                $page instanceof PageDenied => Problem::permissionDenied($page->principalIsAnonymous),
                $page instanceof PageRefused => match ($page) {
                    PageRefused::UnknownPage => PagesModel::unknownPage(),
                    PageRefused::ContentUnreadable, PageRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(PagesModel::page($page));
    }
}
