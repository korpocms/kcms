<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\PreviewDeleteDenied;
use Kcms\Features\Files\Domain\PublicApi\PreviewDeleteFailure;
use Kcms\Features\Files\Domain\PublicApi\PreviewDeleteRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesDeletePreview;
use Kcms\Features\Files\Presentation\Api\Models\FilesItemsRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesItemsRequestFailure;

/**
 * v1/files.delete.preview: what a deletion would remove.
 */
final readonly class FilesDeletePreviewController implements OperationHandler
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

        $result = $this->files->previewDelete($input->ids);
        if ($result instanceof PreviewDeleteFailure) {
            $problem = match (true) {
                $result instanceof PreviewDeleteDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof PreviewDeleteRefused => match ($result) {
                    PreviewDeleteRefused::UnknownEntry => FilesModel::unknownDirectory(),
                    PreviewDeleteRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new FilesDeletePreview($result->files, $result->directories));
    }
}
