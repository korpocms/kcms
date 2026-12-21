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
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateSemesterInputFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterInputHydrator;

/**
 * v1/semesters.save: creates or changes a semester.
 */
final readonly class SemestersSaveController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = SemesterInputHydrator::hydrate($body);
        if ($input instanceof HydrateSemesterInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        try {
            return Response::model(SemestersModel::semester($this->semesters->saveSemester($input->id, $input->displayName, $input->startsOn, $input->endsOn)));
        } catch (SemestersFailed $failed) {
            // Transitional (ADR 037): Semesters is migrated in a later slice.
            return SemestersModel::problem($failed)->toResponse();
        }
    }
}
