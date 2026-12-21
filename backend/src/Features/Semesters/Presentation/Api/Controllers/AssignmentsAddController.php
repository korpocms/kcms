<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFailed;
use Kcms\Features\Semesters\Presentation\Api\Models\AssignmentInputHydrator;

/**
 * v1/semesters.assignments.add: lets a member hold a position.
 */
final readonly class AssignmentsAddController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $input = AssignmentInputHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(SemestersModel::details($this->semesters->addAssignment($input->semesterId, $input->positionId, $input->memberId)));
        } catch (SemestersFailed $failed) {
            throw SemestersModel::problem($failed);
        }
    }
}
