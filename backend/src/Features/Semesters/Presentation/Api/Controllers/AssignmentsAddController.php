<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\AddAssignmentDenied;
use Kcms\Features\Semesters\Domain\PublicApi\AddAssignmentFailure;
use Kcms\Features\Semesters\Domain\PublicApi\AddAssignmentRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\AssignmentInputHydrator;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateAssignmentInputFailure;

/**
 * v1/semesters.assignments.add: lets a member hold a position.
 */
final readonly class AssignmentsAddController implements OperationHandler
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

        $details = $this->semesters->addAssignment($input->semesterId, $input->positionId, $input->memberId);
        if ($details instanceof AddAssignmentFailure) {
            $problem = match (true) {
                $details instanceof AddAssignmentDenied => Problem::permissionDenied($details->principalIsAnonymous),
                $details instanceof AddAssignmentRefused => match ($details) {
                    AddAssignmentRefused::UnknownSemester => SemestersModel::unknownSemester(),
                    AddAssignmentRefused::UnknownPosition => SemestersModel::unknownPosition(),
                    AddAssignmentRefused::Archived => SemestersModel::archivedNotAssigned(),
                    AddAssignmentRefused::UnknownMember => SemestersModel::unknownMember(),
                    AddAssignmentRefused::MembersUnavailable => Problem::internalError(),
                    AddAssignmentRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(SemestersModel::details($details));
    }
}
