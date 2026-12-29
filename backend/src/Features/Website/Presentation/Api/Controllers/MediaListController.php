<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\MediaDenied;
use Kcms\Features\Website\Domain\PublicApi\MediaFailure;
use Kcms\Features\Website\Domain\PublicApi\MediaRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateMediaListRequestFailure;
use Kcms\Features\Website\Presentation\Api\Models\MediaListRequestHydrator;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteImageList;

/**
 * v1/website.media.list: the images of the website.
 */
final readonly class MediaListController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MediaListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateMediaListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $images = $this->pages->media();
        if ($images instanceof MediaFailure) {
            $problem = match (true) {
                $images instanceof MediaDenied => Problem::permissionDenied($images->principalIsAnonymous),
                $images instanceof MediaRefused => match ($images) {
                    MediaRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new WebsiteImageList(array_map(WebsiteModel::image(...), $images)));
    }
}
