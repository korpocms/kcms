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
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateSemesterReferenceFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterReferenceHydrator;

/**
 * v1/semesters.get: a semester with who holds which position.
 */
final readonly class SemestersGetController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = SemesterReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateSemesterReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        try {
            return Response::model(SemestersModel::details($this->semesters->semester($input->id)));
        } catch (SemestersFailed $failed) {
            // Transitional (ADR 037): Semesters is migrated in a later slice.
            return SemestersModel::problem($failed)->toResponse();
        }
    }
}
