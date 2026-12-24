<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\UploadLimit;
use Kcms\Features\Photos\Domain\PublicApi\DeletePhotosDenied;
use Kcms\Features\Photos\Domain\PublicApi\DeletePhotosFailure;
use Kcms\Features\Photos\Domain\PublicApi\DeletePhotosRefused;
use Kcms\Features\Photos\Domain\PublicApi\PhotosFacade;
use Kcms\Features\Photos\Presentation\Api\Models\HydratePhotosSelectionFailure;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosSelectionHydrator;

/**
 * v1/photos.delete: deletes photos of an album for good.
 */
final readonly class DeleteController implements OperationHandler
{
    public function __construct(private PhotosFacade $photos) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PhotosSelectionHydrator::hydrate($body);
        if ($input instanceof HydratePhotosSelectionFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $album = $this->photos->deletePhotos($input->eventId, $input->photoIds);
        if ($album instanceof DeletePhotosFailure) {
            $problem = match (true) {
                $album instanceof DeletePhotosDenied => Problem::permissionDenied($album->principalIsAnonymous),
                $album instanceof DeletePhotosRefused => match ($album) {
                    DeletePhotosRefused::UnknownEvent => PhotosModel::unknownEvent(),
                    DeletePhotosRefused::UnknownPhoto => PhotosModel::unknownPhoto(),
                    DeletePhotosRefused::DatabaseFailed, DeletePhotosRefused::EventsUnavailable, DeletePhotosRefused::NamesUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(PhotosModel::album($album, UploadLimit::current()));
    }
}
