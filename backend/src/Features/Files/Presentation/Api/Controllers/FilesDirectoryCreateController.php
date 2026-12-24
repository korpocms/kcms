<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\CreateDirectoryDenied;
use Kcms\Features\Files\Domain\PublicApi\CreateDirectoryFailure;
use Kcms\Features\Files\Domain\PublicApi\CreateDirectoryNameTaken;
use Kcms\Features\Files\Domain\PublicApi\CreateDirectoryRefused;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Presentation\Api\Models\FilesDirectoryCreateRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesDirectoryCreateRequestFailure;

/**
 * v1/files.directory.create: a directory in a parent, or a root.
 */
final readonly class FilesDirectoryCreateController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesDirectoryCreateRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesDirectoryCreateRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->createDirectory($input->parentId, $input->name);
        if ($result instanceof CreateDirectoryFailure) {
            $problem = match (true) {
                $result instanceof CreateDirectoryDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof CreateDirectoryNameTaken => FilesModel::nameTaken(),
                $result instanceof CreateDirectoryRefused => match ($result) {
                    CreateDirectoryRefused::UnknownDirectory => FilesModel::unknownDirectory(),
                    CreateDirectoryRefused::InvalidName => FilesModel::invalidName(),
                    CreateDirectoryRefused::RandomnessFailed,
                    CreateDirectoryRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(FilesModel::entry($result));
    }
}
