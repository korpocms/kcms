<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\GroupOptionView;
use Kcms\Features\Files\Domain\PublicApi\PreviewMoveDenied;
use Kcms\Features\Files\Domain\PublicApi\PreviewMoveFailure;
use Kcms\Features\Files\Domain\PublicApi\PreviewMoveRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesGroupOption;
use Kcms\Features\Files\Presentation\Api\Models\FilesMovePreview;
use Kcms\Features\Files\Presentation\Api\Models\FilesMovePreviewRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesMovePreviewRequestFailure;

/**
 * v1/files.move.preview: what a move would change.
 */
final readonly class FilesMovePreviewController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesMovePreviewRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesMovePreviewRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->previewMove($input->ids, $input->targetId);
        if ($result instanceof PreviewMoveFailure) {
            $problem = match (true) {
                $result instanceof PreviewMoveDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof PreviewMoveRefused => match ($result) {
                    PreviewMoveRefused::UnknownEntry => FilesModel::unknownDirectory(),
                    PreviewMoveRefused::MoveIntoOwnSubtree => FilesModel::moveIntoOwnSubtree(),
                    PreviewMoveRefused::Unavailable => Problem::internalError(),
                    PreviewMoveRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }
        $option = static fn (GroupOptionView $group): FilesGroupOption => new FilesGroupOption($group->ref, $group->name, $group->kind);

        return Response::model(new FilesMovePreview(array_map($option, $result->gains), array_map($option, $result->loses), $result->conflicts));
    }
}
