<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\DeleteDenied;
use Kcms\Features\Files\Domain\PublicApi\DeleteFailure;
use Kcms\Features\Files\Domain\PublicApi\DeleteRefused;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Presentation\Api\Models\FilesDeleted;
use Kcms\Features\Files\Presentation\Api\Models\FilesItemsRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesItemsRequestFailure;

/**
 * v1/files.delete: deletes directories and files permanently.
 */
final readonly class FilesDeleteController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesItemsRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesItemsRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->delete($input->ids);
        if ($result instanceof DeleteFailure) {
            $problem = match (true) {
                $result instanceof DeleteDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof DeleteRefused => match ($result) {
                    DeleteRefused::UnknownEntry => FilesModel::unknownDirectory(),
                    DeleteRefused::MaintenanceInProgress => FilesModel::maintenanceInProgress(),
                    DeleteRefused::MaintenanceLockFailed => Problem::internalError(),
                    DeleteRefused::RandomnessFailed => Problem::internalError(),
                    DeleteRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new FilesDeleted($result));
    }
}
