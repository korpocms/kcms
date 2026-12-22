<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\ActivityDenied;
use Kcms\Features\Files\Domain\PublicApi\ActivityFailure;
use Kcms\Features\Files\Domain\PublicApi\ActivityRefused;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Presentation\Api\Models\FilesActivityListRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesActivityListRequestFailure;

/**
 * v1/files.activity.list: a page of the activity log. A cursor
 * no page returned is answered like an invalid field (ADR 032).
 */
final readonly class FilesActivityListController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesActivityListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesActivityListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->activity($input->cursor);
        if ($result instanceof ActivityFailure) {
            $problem = match (true) {
                $result instanceof ActivityDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ActivityRefused => match ($result) {
                    ActivityRefused::InvalidCursor => Problem::fromViolations([new RequestViolation('/cursor', 'is not a cursor of the activity log')]),
                    ActivityRefused::Unavailable => Problem::internalError(),
                    ActivityRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(FilesModel::activity($result));
    }
}
