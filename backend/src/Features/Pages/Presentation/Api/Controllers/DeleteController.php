<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Pages\Domain\PublicApi\DeleteDenied;
use Kcms\Features\Pages\Domain\PublicApi\DeleteFailure;
use Kcms\Features\Pages\Domain\PublicApi\DeleteRefused;
use Kcms\Features\Pages\Domain\PublicApi\PagesFacade;
use Kcms\Features\Pages\Presentation\Api\Models\DeleteResponse;
use Kcms\Features\Pages\Presentation\Api\Models\HydratePagesPageReferenceFailure;
use Kcms\Features\Pages\Presentation\Api\Models\PagesPageReferenceHydrator;

/**
 * v1/pages.delete: deletes a page that is not published.
 */
final readonly class DeleteController implements OperationHandler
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

        $failure = $this->pages->delete($input->pageId);
        if ($failure instanceof DeleteFailure) {
            $problem = match (true) {
                $failure instanceof DeleteDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof DeleteRefused => match ($failure) {
                    DeleteRefused::UnknownPage => PagesModel::unknownPage(),
                    DeleteRefused::IsPublished => PagesModel::stillPublished(),
                    DeleteRefused::IsHomepage => PagesModel::isHomepage(),
                    DeleteRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new DeleteResponse());
    }
}
