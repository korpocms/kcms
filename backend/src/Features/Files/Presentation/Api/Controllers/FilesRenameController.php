<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\RenameDenied;
use Kcms\Features\Files\Domain\PublicApi\RenameFailure;
use Kcms\Features\Files\Domain\PublicApi\RenameRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesRenameRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesRenameRequestFailure;

/**
 * v1/files.rename: renames a directory or file.
 */
final readonly class FilesRenameController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesRenameRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesRenameRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->rename($input->id, $input->name);
        if ($result instanceof RenameFailure) {
            $problem = match (true) {
                $result instanceof RenameDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof RenameRefused => match ($result) {
                    RenameRefused::UnknownEntry => FilesModel::unknownDirectory(),
                    RenameRefused::InvalidName => FilesModel::invalidName(),
                    RenameRefused::NameTaken => FilesModel::nameTaken(),
                    RenameRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(FilesModel::entry($result));
    }
}
