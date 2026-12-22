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
use Kcms\Features\Files\Domain\PublicApi\GrantChange;
use Kcms\Features\Files\Domain\PublicApi\GrantLevel;
use Kcms\Features\Files\Domain\PublicApi\SetGrantsDenied;
use Kcms\Features\Files\Domain\PublicApi\SetGrantsFailure;
use Kcms\Features\Files\Domain\PublicApi\SetGrantsRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesGrantChange;
use Kcms\Features\Files\Presentation\Api\Models\FilesGrants;
use Kcms\Features\Files\Presentation\Api\Models\FilesGrantsSetRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesGrantsSetRequestFailure;

/**
 * v1/files.grants.set: replaces the grants of a directory.
 */
final readonly class FilesGrantsSetController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesGrantsSetRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesGrantsSetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->setGrants($input->directoryId, array_map(
            static fn (FilesGrantChange $grant): GrantChange => new GrantChange(
                $grant->groupRef,
                GrantLevel::tryFrom($grant->level) ?? throw new Unrecoverable('the hydrator accepts only the levels of the spec'),
            ),
            $input->grants,
        ));
        if ($result instanceof SetGrantsFailure) {
            $problem = match (true) {
                $result instanceof SetGrantsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SetGrantsRefused => match ($result) {
                    SetGrantsRefused::UnknownDirectory => FilesModel::unknownDirectory(),
                    SetGrantsRefused::UnknownGroup => FilesModel::unknownGroup(),
                    SetGrantsRefused::Unavailable,
                    SetGrantsRefused::RandomnessFailed,
                    SetGrantsRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new FilesGrants(FilesModel::grants($result)));
    }
}
