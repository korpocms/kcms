<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Photos\Domain\PublicApi\AlbumsDenied;
use Kcms\Features\Photos\Domain\PublicApi\AlbumsFailure;
use Kcms\Features\Photos\Domain\PublicApi\AlbumsRefused;
use Kcms\Features\Photos\Domain\PublicApi\PhotosFacade;
use Kcms\Features\Photos\Presentation\Api\Models\HydratePhotosAlbumRangeFailure;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosAlbumList;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosAlbumRangeHydrator;

/**
 * v1/photos.albums.list: the events with photos whose first day lies in
 * the range.
 */
final readonly class AlbumsListController implements OperationHandler
{
    public function __construct(private PhotosFacade $photos) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PhotosAlbumRangeHydrator::hydrate($body);
        if ($input instanceof HydratePhotosAlbumRangeFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->photos->albums($input->from, $input->to);
        if ($result instanceof AlbumsFailure) {
            $problem = match (true) {
                $result instanceof AlbumsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof AlbumsRefused => match ($result) {
                    AlbumsRefused::DatabaseFailed, AlbumsRefused::EventsUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PhotosAlbumList(array_map(PhotosModel::card(...), $result->albums), array_map(PhotosModel::choice(...), $result->eventsWithoutPhotos), $result->canUpload));
    }
}
