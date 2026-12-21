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
use Kcms\Features\Semesters\Presentation\Api\Models\HydratePositionReferenceFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\PositionReferenceHydrator;
use Kcms\Features\Semesters\Presentation\Api\Models\SemestersDone;

/**
 * v1/semesters.positions.delete: deletes a position.
 */
final readonly class PositionsDeleteController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PositionReferenceHydrator::hydrate($body);
        if ($input instanceof HydratePositionReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        try {
            $this->semesters->deletePosition($input->id);

            return Response::model(new SemestersDone());
        } catch (SemestersFailed $failed) {
            // Transitional (ADR 037): Semesters is migrated in a later slice.
            return SemestersModel::problem($failed)->toResponse();
        }
    }
}
