<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\MultipartJsonFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\UploadedFileFailure;
use Kcms\Features\Photos\Domain\PublicApi\PhotosFacade;
use Kcms\Features\Photos\Domain\PublicApi\UploadDenied;
use Kcms\Features\Photos\Domain\PublicApi\UploadFailure;
use Kcms\Features\Photos\Domain\PublicApi\UploadRefused;
use Kcms\Features\Photos\Presentation\Api\Models\HydratePhotosUploadMetaFailure;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosUploadMetaHydrator;

/**
 * v1/photos.upload: a photo into the album of an event, as an upload
 * (ADR 032): the part meta with the JSON object, the part file with the
 * image. A file larger than the host accepts answers 413.
 */
final readonly class UploadController implements OperationHandler
{
    private const string META = 'meta';
    private const string FILE = 'file';

    public function __construct(private PhotosFacade $photos) {}

    public function handle(Request $request): Response
    {
        $meta = $request->multipartJson(self::META);
        if ($meta instanceof MultipartJsonFailure) {
            return Problem::fromMultipartJsonFailure($meta, self::META)->toResponse();
        }
        $input = PhotosUploadMetaHydrator::hydrate($meta);
        if ($input instanceof HydratePhotosUploadMetaFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $file = $request->uploadedFile(self::FILE);
        if ($file instanceof UploadedFileFailure) {
            $problem = match ($file) {
                UploadedFileFailure::TooLarge => Problem::payloadTooLarge(),
                UploadedFileFailure::Missing => Problem::badRequest('The request needs the form field "file" with the image.'),
                UploadedFileFailure::Partial => Problem::badRequest('The upload broke off before the image was complete.'),
                UploadedFileFailure::NotMultipart => Problem::unsupportedMediaType('multipart/form-data'),
                UploadedFileFailure::Failed => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        $photo = $this->photos->upload($input->eventId, $file->clientName, $file->temporaryPath, $input->takenAt);
        if ($photo instanceof UploadFailure) {
            $problem = match (true) {
                $photo instanceof UploadDenied => Problem::permissionDenied($photo->principalIsAnonymous),
                $photo instanceof UploadRefused => match ($photo) {
                    UploadRefused::UnknownEvent => PhotosModel::unknownEvent(),
                    UploadRefused::UnsupportedImage => PhotosModel::unsupportedImage(),
                    UploadRefused::ImageTooLarge => PhotosModel::imageTooLarge(),
                    UploadRefused::ProcessingUnavailable => PhotosModel::processingUnavailable(),
                    UploadRefused::RandomnessFailed,
                    UploadRefused::StorageFailed,
                    UploadRefused::DatabaseFailed,
                    UploadRefused::EventsUnavailable,
                    UploadRefused::NamesUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(PhotosModel::photo($photo));
    }
}
