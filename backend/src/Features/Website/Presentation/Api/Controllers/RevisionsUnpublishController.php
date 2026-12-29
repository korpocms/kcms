<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\UnpublishDenied;
use Kcms\Features\Website\Domain\PublicApi\UnpublishFailure;
use Kcms\Features\Website\Domain\PublicApi\UnpublishRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsitePageReferenceFailure;
use Kcms\Features\Website\Presentation\Api\Models\WebsitePageReferenceHydrator;
use Kcms\Features\Website\Presentation\Api\Models\WebsitePublication;

/**
 * v1/website.revisions.unpublish: takes a page away from visitors.
 */
final readonly class RevisionsUnpublishController implements OperationHandler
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

        $failure = $this->pages->unpublish($input->pageId);
        if ($failure instanceof UnpublishFailure) {
            $problem = match (true) {
                $failure instanceof UnpublishDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof UnpublishRefused => match ($failure) {
                    UnpublishRefused::UnknownPage => WebsiteModel::unknownPage(),
                    UnpublishRefused::IsHomepage => WebsiteModel::isHomepage(),
                    UnpublishRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new WebsitePublication(null));
    }
}
