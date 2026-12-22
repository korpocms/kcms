<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\MoveDenied;
use Kcms\Features\Files\Domain\PublicApi\MoveFailure;
use Kcms\Features\Files\Domain\PublicApi\MoveRefused;
use Kcms\Features\Files\Domain\PublicApi\OnConflict;
use Kcms\Features\Files\Presentation\Api\Models\FilesEntries;
use Kcms\Features\Files\Presentation\Api\Models\FilesMoveRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesMoveRequestFailure;

/**
 * v1/files.move: moves directories and files into a directory.
 */
final readonly class FilesMoveController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesMoveRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesMoveRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->move($input->ids, $input->targetId, OnConflict::tryFrom($input->onConflict) ?? throw new Unrecoverable('the hydrator accepts only the conflict choices of the spec'));
        if ($result instanceof MoveFailure) {
            $problem = match (true) {
                $result instanceof MoveDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof MoveRefused => match ($result) {
                    MoveRefused::UnknownEntry => FilesModel::unknownDirectory(),
                    MoveRefused::MoveIntoOwnSubtree => FilesModel::moveIntoOwnSubtree(),
                    MoveRefused::NameTaken => FilesModel::nameTaken(),
                    MoveRefused::MaintenanceInProgress => FilesModel::maintenanceInProgress(),
                    MoveRefused::MaintenanceLockFailed => Problem::internalError(),
                    MoveRefused::RandomnessFailed => Problem::internalError(),
                    MoveRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new FilesEntries(array_map(FilesModel::entry(...), $result)));
    }
}
