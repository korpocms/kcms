<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\UploadLimit;
use Kcms\Features\Photos\Domain\PublicApi\PhotosFacade;
use Kcms\Features\Photos\Domain\PublicApi\SetVisibilityDenied;
use Kcms\Features\Photos\Domain\PublicApi\SetVisibilityFailure;
use Kcms\Features\Photos\Domain\PublicApi\SetVisibilityRefused;
use Kcms\Features\Photos\Presentation\Api\Models\HydratePhotosVisibilityInputFailure;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosVisibilityInputHydrator;

/**
 * v1/photos.visibility.set: makes photos of an album internal or public.
 */
final readonly class VisibilitySetController implements OperationHandler
{
    public function __construct(private PhotosFacade $photos) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PhotosVisibilityInputHydrator::hydrate($body);
        if ($input instanceof HydratePhotosVisibilityInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $album = $this->photos->setVisibility($input->eventId, $input->photoIds, $input->isPublic);
        if ($album instanceof SetVisibilityFailure) {
            $problem = match (true) {
                $album instanceof SetVisibilityDenied => Problem::permissionDenied($album->principalIsAnonymous),
                $album instanceof SetVisibilityRefused => match ($album) {
                    SetVisibilityRefused::UnknownEvent => PhotosModel::unknownEvent(),
                    SetVisibilityRefused::UnknownPhoto => PhotosModel::unknownPhoto(),
                    SetVisibilityRefused::DatabaseFailed, SetVisibilityRefused::EventsUnavailable, SetVisibilityRefused::NamesUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(PhotosModel::album($album, UploadLimit::current()));
    }
}
