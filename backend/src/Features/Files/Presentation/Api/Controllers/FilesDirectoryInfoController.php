<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\DirectoryInfoDenied;
use Kcms\Features\Files\Domain\PublicApi\DirectoryInfoFailure;
use Kcms\Features\Files\Domain\PublicApi\DirectoryInfoRefused;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Presentation\Api\Models\FilesDirectoryInfoRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesDirectoryInfoRequestFailure;

/**
 * v1/files.directory.info: the grants of a directory and what it holds.
 */
final readonly class FilesDirectoryInfoController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesDirectoryInfoRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesDirectoryInfoRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->directoryInfo($input->directoryId);
        if ($result instanceof DirectoryInfoFailure) {
            $problem = match (true) {
                $result instanceof DirectoryInfoDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof DirectoryInfoRefused => match ($result) {
                    DirectoryInfoRefused::UnknownDirectory => FilesModel::unknownDirectory(),
                    DirectoryInfoRefused::Unavailable,
                    DirectoryInfoRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(FilesModel::directoryInfo($result));
    }
}
