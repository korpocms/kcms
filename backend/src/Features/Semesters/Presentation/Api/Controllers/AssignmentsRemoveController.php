<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\RemoveAssignmentDenied;
use Kcms\Features\Semesters\Domain\PublicApi\RemoveAssignmentFailure;
use Kcms\Features\Semesters\Domain\PublicApi\RemoveAssignmentRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\AssignmentInputHydrator;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateAssignmentInputFailure;

/**
 * v1/semesters.assignments.remove: ends holding a position.
 */
final readonly class AssignmentsRemoveController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AssignmentInputHydrator::hydrate($body);
        if ($input instanceof HydrateAssignmentInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $details = $this->semesters->removeAssignment($input->semesterId, $input->positionId, $input->memberId);
        if ($details instanceof RemoveAssignmentFailure) {
            $problem = match (true) {
                $details instanceof RemoveAssignmentDenied => Problem::permissionDenied($details->principalIsAnonymous),
                $details instanceof RemoveAssignmentRefused => match ($details) {
                    RemoveAssignmentRefused::UnknownSemester => SemestersModel::unknownSemester(),
                    RemoveAssignmentRefused::MembersUnavailable => Problem::internalError(),
                    RemoveAssignmentRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(SemestersModel::details($details));
    }
}
