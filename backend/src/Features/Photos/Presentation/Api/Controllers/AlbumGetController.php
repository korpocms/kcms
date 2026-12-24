<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\UploadLimit;
use Kcms\Features\Photos\Domain\PublicApi\AlbumDenied;
use Kcms\Features\Photos\Domain\PublicApi\AlbumFailure;
use Kcms\Features\Photos\Domain\PublicApi\AlbumRefused;
use Kcms\Features\Photos\Domain\PublicApi\PhotosFacade;
use Kcms\Features\Photos\Presentation\Api\Models\HydratePhotosAlbumReferenceFailure;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosAlbumReferenceHydrator;

/**
 * v1/photos.album.get: the album of an event.
 */
final readonly class AlbumGetController implements OperationHandler
{
    public function __construct(private PhotosFacade $photos) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PhotosAlbumReferenceHydrator::hydrate($body);
        if ($input instanceof HydratePhotosAlbumReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $album = $this->photos->album($input->eventId);
        if ($album instanceof AlbumFailure) {
            $problem = match (true) {
                $album instanceof AlbumDenied => Problem::permissionDenied($album->principalIsAnonymous),
                $album instanceof AlbumRefused => match ($album) {
                    AlbumRefused::UnknownEvent => PhotosModel::unknownEvent(),
                    AlbumRefused::DatabaseFailed, AlbumRefused::EventsUnavailable, AlbumRefused::NamesUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(PhotosModel::album($album, UploadLimit::current()));
    }
}
