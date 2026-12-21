<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\DischargeDenied;
use Kcms\Features\Semesters\Domain\PublicApi\DischargeFailure;
use Kcms\Features\Semesters\Domain\PublicApi\DischargeRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\DischargeInputHydrator;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateDischargeInputFailure;

/**
 * v1/semesters.assignments.discharge: discharges a Charge or takes that back.
 */
final readonly class AssignmentsDischargeController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DischargeInputHydrator::hydrate($body);
        if ($input instanceof HydrateDischargeInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $details = $this->semesters->discharge($input->semesterId, $input->positionId, $input->memberId, $input->isDischarged);
        if ($details instanceof DischargeFailure) {
            $problem = match (true) {
                $details instanceof DischargeDenied => Problem::permissionDenied($details->principalIsAnonymous),
                $details instanceof DischargeRefused => match ($details) {
                    DischargeRefused::UnknownSemester => SemestersModel::unknownSemester(),
                    DischargeRefused::NotHeld => SemestersModel::notHeld(),
                    DischargeRefused::UnknownPosition => SemestersModel::unknownPosition(),
                    DischargeRefused::NotACharge => SemestersModel::notACharge(),
                    DischargeRefused::OwnCharge => SemestersModel::ownCharge(),
                    DischargeRefused::MembersUnavailable => Problem::internalError(),
                    DischargeRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(SemestersModel::details($details));
    }
}
