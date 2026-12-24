<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\UploadLimit;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\ListDenied;
use Kcms\Features\Files\Domain\PublicApi\ListFailure;
use Kcms\Features\Files\Domain\PublicApi\ListRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesListRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesListRequestFailure;

/**
 * v1/files.list: a directory, or the roots, with what the caller may see,
 * and the upload limit of the host.
 */
final readonly class FilesListController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->list($input->directoryId);
        if ($result instanceof ListFailure) {
            $problem = match (true) {
                $result instanceof ListDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ListRefused => match ($result) {
                    ListRefused::UnknownDirectory => FilesModel::unknownDirectory(),
                    ListRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(FilesModel::listing($result, UploadLimit::current()));
    }
}
