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
use Kcms\Features\Files\Domain\PublicApi\SearchGroupsDenied;
use Kcms\Features\Files\Domain\PublicApi\SearchGroupsFailure;
use Kcms\Features\Files\Domain\PublicApi\SearchGroupsRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesGroupOption;
use Kcms\Features\Files\Presentation\Api\Models\FilesGroupsSearchRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\FilesGroupsSearchResult;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesGroupsSearchRequestFailure;

/**
 * v1/files.groups.search: the positions and statuses the grant editor
 * offers.
 */
final readonly class FilesGroupsSearchController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesGroupsSearchRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesGroupsSearchRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->searchGroups($input->query);
        if ($result instanceof SearchGroupsFailure) {
            $problem = match (true) {
                $result instanceof SearchGroupsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SearchGroupsRefused => match ($result) {
                    SearchGroupsRefused::Unavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new FilesGroupsSearchResult(array_map(
            static fn (GroupOptionView $group): FilesGroupOption => new FilesGroupOption($group->ref, $group->name, $group->kind),
            $result,
        )));
    }
}
