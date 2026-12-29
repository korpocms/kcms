<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\MultipartJsonFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\UploadedFileFailure;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Domain\PublicApi\SaveFaviconDenied;
use Kcms\Features\Association\Domain\PublicApi\SaveFaviconFailure;
use Kcms\Features\Association\Domain\PublicApi\SaveFaviconRefused;
use Kcms\Features\Association\Presentation\Api\Models\AssociationFaviconUploadMetaHydrator;
use Kcms\Features\Association\Presentation\Api\Models\HydrateAssociationFaviconUploadMetaFailure;

/**
 * v1/association.favicon.upload: replaces the favicon, as an upload
 * (ADR 032): the part meta with an empty JSON object, the part file with
 * the PNG. A refused image is answered like an invalid field, at /file; a
 * file larger than the host accepts answers 413.
 */
final readonly class FaviconUploadController implements OperationHandler
{
    private const string META = 'meta';
    private const string FILE = 'file';

    public function __construct(private AssociationFacade $association) {}

    public function handle(Request $request): Response
    {
        $meta = $request->multipartJson(self::META);
        if ($meta instanceof MultipartJsonFailure) {
            return Problem::fromMultipartJsonFailure($meta, self::META)->toResponse();
        }
        $input = AssociationFaviconUploadMetaHydrator::hydrate($meta);
        if ($input instanceof HydrateAssociationFaviconUploadMetaFailure) {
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

        $settings = $this->association->saveFavicon($file->temporaryPath);
        if ($settings instanceof SaveFaviconFailure) {
            $problem = match (true) {
                $settings instanceof SaveFaviconDenied => Problem::permissionDenied($settings->principalIsAnonymous),
                $settings instanceof SaveFaviconRefused => match ($settings) {
                    SaveFaviconRefused::NotPng => self::refused('The image is a PNG.'),
                    SaveFaviconRefused::NotSquare => self::refused('The image is as wide as high.'),
                    SaveFaviconRefused::TooManyPixels => self::refused('The image has at most 256 pixels per side.'),
                    SaveFaviconRefused::TooManyBytes => self::refused('The image has at most 200 KB.'),
                    SaveFaviconRefused::StorageFailed,
                    SaveFaviconRefused::DatabaseFailed,
                    SaveFaviconRefused::ConfigurationFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(SettingsModel::of($settings));
    }

    private static function refused(string $detail): Problem
    {
        return Problem::fromViolations([new RequestViolation('/'.self::FILE, $detail)]);
    }
}
