<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Pages\Domain\PublicApi\PagesFacade;
use Kcms\Features\Pages\Domain\PublicApi\UnpublishDenied;
use Kcms\Features\Pages\Domain\PublicApi\UnpublishFailure;
use Kcms\Features\Pages\Domain\PublicApi\UnpublishRefused;
use Kcms\Features\Pages\Presentation\Api\Models\HydratePagesPageReferenceFailure;
use Kcms\Features\Pages\Presentation\Api\Models\PagesPageReferenceHydrator;
use Kcms\Features\Pages\Presentation\Api\Models\PagesPublication;

/**
 * v1/pages.revisions.unpublish: takes a page away from visitors.
 */
final readonly class RevisionsUnpublishController implements OperationHandler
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

        $failure = $this->pages->unpublish($input->pageId);
        if ($failure instanceof UnpublishFailure) {
            $problem = match (true) {
                $failure instanceof UnpublishDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof UnpublishRefused => match ($failure) {
                    UnpublishRefused::UnknownPage => PagesModel::unknownPage(),
                    UnpublishRefused::IsHomepage => PagesModel::isHomepage(),
                    UnpublishRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PagesPublication(null));
    }
}
