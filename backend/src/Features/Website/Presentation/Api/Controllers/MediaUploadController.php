<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\MultipartJsonFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\UploadedFileFailure;
use Kcms\Features\Website\Domain\PublicApi\UploadMediaDenied;
use Kcms\Features\Website\Domain\PublicApi\UploadMediaFailure;
use Kcms\Features\Website\Domain\PublicApi\UploadMediaRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsiteImageUploadMetaFailure;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteImageUploadMetaHydrator;

/**
 * v1/website.media.upload: an image for the website, as an upload
 * (ADR 032): the part meta, an empty JSON object, and the part file with
 * the image. A file larger than the host accepts answers 413.
 */
final readonly class MediaUploadController implements OperationHandler
{
    private const string META = 'meta';
    private const string FILE = 'file';

    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $meta = $request->multipartJson(self::META);
        if ($meta instanceof MultipartJsonFailure) {
            return Problem::fromMultipartJsonFailure($meta, self::META)->toResponse();
        }
        $input = WebsiteImageUploadMetaHydrator::hydrate($meta);
        if ($input instanceof HydrateWebsiteImageUploadMetaFailure) {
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

        $image = $this->pages->uploadMedia($file->clientName, $file->temporaryPath);
        if ($image instanceof UploadMediaFailure) {
            $problem = match (true) {
                $image instanceof UploadMediaDenied => Problem::permissionDenied($image->principalIsAnonymous),
                $image instanceof UploadMediaRefused => match ($image) {
                    UploadMediaRefused::UnsupportedImage => WebsiteModel::unsupportedImage(),
                    UploadMediaRefused::TooLarge => WebsiteModel::imageTooLarge(),
                    UploadMediaRefused::ProcessingUnavailable => WebsiteModel::processingUnavailable(),
                    UploadMediaRefused::RandomnessFailed,
                    UploadMediaRefused::StorageFailed,
                    UploadMediaRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(WebsiteModel::image($image));
    }
}
