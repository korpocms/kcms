<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\MultipartJsonFailure;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\UploadedFileFailure;
use Kcms\Features\Organizations\Presentation\Api\Models\HydrateOrganizationsImportMetaFailure;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationsImportMetaHydrator;

/**
 * Reads the file to import from an upload (ADR 032): the part meta with
 * an empty JSON object, the part file with the file. A file larger than
 * the host accepts answers 413.
 */
final class ImportUpload
{
    private const string META = 'meta';

    private const string FILE = 'file';

    private function __construct() {}

    /**
     * The bytes of the file, or the problem that answers the request.
     */
    public static function bytes(Request $request): Response|string
    {
        $meta = $request->multipartJson(self::META);
        if ($meta instanceof MultipartJsonFailure) {
            return Problem::fromMultipartJsonFailure($meta, self::META)->toResponse();
        }
        $input = OrganizationsImportMetaHydrator::hydrate($meta);
        if ($input instanceof HydrateOrganizationsImportMetaFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $file = $request->uploadedFile(self::FILE);
        if ($file instanceof UploadedFileFailure) {
            $problem = match ($file) {
                UploadedFileFailure::TooLarge => Problem::payloadTooLarge(),
                UploadedFileFailure::Missing => Problem::badRequest('The request needs the form field "file" with the file to import.'),
                UploadedFileFailure::Partial => Problem::badRequest('The upload broke off before the file was complete.'),
                UploadedFileFailure::NotMultipart => Problem::unsupportedMediaType('multipart/form-data'),
                UploadedFileFailure::Failed => Problem::internalError(),
            };

            return $problem->toResponse();
        }
        $bytes = file_get_contents($file->temporaryPath);

        return false === $bytes ? Problem::internalError()->toResponse() : $bytes;
    }
}
