<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\MultipartJsonFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\UploadedFileFailure;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\OnConflict;
use Kcms\Features\Files\Domain\PublicApi\UploadDenied;
use Kcms\Features\Files\Domain\PublicApi\UploadFailure;
use Kcms\Features\Files\Domain\PublicApi\UploadNameTaken;
use Kcms\Features\Files\Domain\PublicApi\UploadRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesUploadMetaHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesUploadMetaFailure;

/**
 * v1/files.upload: a file into a directory, as an upload (ADR 032): the
 * part meta with the JSON object, the part file with the bytes. A file
 * larger than the host accepts answers 413.
 */
final readonly class FilesUploadController implements OperationHandler
{
    private const string META = 'meta';

    private const string FILE = 'file';

    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $meta = $request->multipartJson(self::META);
        if ($meta instanceof MultipartJsonFailure) {
            return Problem::fromMultipartJsonFailure($meta, self::META)->toResponse();
        }
        $input = FilesUploadMetaHydrator::hydrate($meta);
        if ($input instanceof HydrateFilesUploadMetaFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $onConflict = OnConflict::tryFrom($input->onConflict);
        if (null === $onConflict) {
            throw new Unrecoverable('the hydrator accepts only the cases of onConflict');
        }
        $file = $request->uploadedFile(self::FILE);
        if ($file instanceof UploadedFileFailure) {
            $problem = match ($file) {
                UploadedFileFailure::TooLarge => Problem::payloadTooLarge(),
                UploadedFileFailure::Missing => Problem::badRequest('The request needs the form field "file" with the file.'),
                UploadedFileFailure::Partial => Problem::badRequest('The upload broke off before the file was complete.'),
                UploadedFileFailure::NotMultipart => Problem::unsupportedMediaType('multipart/form-data'),
                UploadedFileFailure::Failed => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        $result = $this->files->upload($input->directoryId, $file->clientName, $file->temporaryPath, $onConflict);
        if ($result instanceof UploadFailure) {
            $problem = match (true) {
                $result instanceof UploadDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof UploadNameTaken => FilesModel::nameTaken(),
                $result instanceof UploadRefused => match ($result) {
                    UploadRefused::UnknownDirectory => FilesModel::unknownDirectory(),
                    UploadRefused::InvalidName => FilesModel::invalidName(),
                    UploadRefused::MaintenanceInProgress => FilesModel::maintenanceInProgress(),
                    UploadRefused::InsufficientSpace => FilesModel::insufficientSpace(),
                    UploadRefused::MaintenanceLockFailed,
                    UploadRefused::RandomnessFailed,
                    UploadRefused::StorageFailed,
                    UploadRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(FilesModel::entry($result));
    }
}
