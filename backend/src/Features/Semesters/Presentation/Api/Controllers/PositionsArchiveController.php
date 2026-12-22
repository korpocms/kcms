<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\ArchivePositionDenied;
use Kcms\Features\Semesters\Domain\PublicApi\ArchivePositionFailure;
use Kcms\Features\Semesters\Domain\PublicApi\ArchivePositionRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\HydratePositionArchiveInputFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\PositionArchiveInputHydrator;

/**
 * v1/semesters.positions.archive: archives a position or brings it back.
 */
final readonly class PositionsArchiveController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PositionArchiveInputHydrator::hydrate($body);
        if ($input instanceof HydratePositionArchiveInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $position = $this->semesters->archivePosition($input->id, $input->isArchived);
        if ($position instanceof ArchivePositionFailure) {
            $problem = match (true) {
                $position instanceof ArchivePositionDenied => Problem::permissionDenied($position->principalIsAnonymous),
                $position instanceof ArchivePositionRefused => match ($position) {
                    ArchivePositionRefused::UnknownPosition => SemestersModel::unknownPosition(),
                    ArchivePositionRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(SemestersModel::position($position));
    }
}
