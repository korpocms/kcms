<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\DeleteMediaDenied;
use Kcms\Features\Website\Domain\PublicApi\DeleteMediaInUse;
use Kcms\Features\Website\Domain\PublicApi\DeleteMediaRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsiteImageReferenceFailure;
use Kcms\Features\Website\Presentation\Api\Models\MediaDeleteResponse;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteImageReferenceHydrator;

/**
 * v1/website.media.delete: deletes an image that no page shows.
 */
final readonly class MediaDeleteController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = WebsiteImageReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateWebsiteImageReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $failure = $this->pages->deleteMedia($input->imageId);
        if (null !== $failure) {
            $problem = match (true) {
                $failure instanceof DeleteMediaDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof DeleteMediaInUse => WebsiteModel::imageInUse($failure->pages),
                $failure instanceof DeleteMediaRefused => match ($failure) {
                    DeleteMediaRefused::UnknownImage => WebsiteModel::unknownImage(),
                    DeleteMediaRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new MediaDeleteResponse());
    }
}
