<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\ChangeSlugDenied;
use Kcms\Features\Website\Domain\PublicApi\ChangeSlugFailure;
use Kcms\Features\Website\Domain\PublicApi\ChangeSlugRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsiteSlugInputFailure;
use Kcms\Features\Website\Presentation\Api\Models\PagesChangeSlugResponse;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteSlugInputHydrator;

/**
 * v1/website.pages.changeSlug: moves a page to another address.
 */
final readonly class PagesChangeSlugController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = WebsiteSlugInputHydrator::hydrate($body);
        if ($input instanceof HydrateWebsiteSlugInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $failure = $this->pages->changeSlug($input->pageId, $input->slug);
        if ($failure instanceof ChangeSlugFailure) {
            $problem = match (true) {
                $failure instanceof ChangeSlugDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof ChangeSlugRefused => match ($failure) {
                    ChangeSlugRefused::UnknownPage => WebsiteModel::unknownPage(),
                    ChangeSlugRefused::SlugMalformed => WebsiteModel::slugMalformed(),
                    ChangeSlugRefused::SlugReserved => WebsiteModel::slugReserved(),
                    ChangeSlugRefused::SlugTaken => WebsiteModel::slugTaken(),
                    ChangeSlugRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PagesChangeSlugResponse());
    }
}
