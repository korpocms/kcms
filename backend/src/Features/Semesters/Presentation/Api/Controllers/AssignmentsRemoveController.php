<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFailed;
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

        try {
            return Response::model(SemestersModel::details($this->semesters->removeAssignment($input->semesterId, $input->positionId, $input->memberId)));
        } catch (SemestersFailed $failed) {
            // Transitional (ADR 037): Semesters is migrated in a later slice.
            return SemestersModel::problem($failed)->toResponse();
        }
    }
}
