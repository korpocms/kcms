<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFailed;
use Kcms\Features\Semesters\Presentation\Api\Models\DischargeInputHydrator;

/**
 * v1/semesters.assignments.discharge: discharges a Charge or takes that back.
 */
final readonly class AssignmentsDischargeController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $input = DischargeInputHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(SemestersModel::details($this->semesters->discharge($input->semesterId, $input->positionId, $input->memberId, $input->isDischarged)));
        } catch (SemestersFailed $failed) {
            throw SemestersModel::problem($failed);
        }
    }
}
