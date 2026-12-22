<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\DeleteSemesterDenied;
use Kcms\Features\Semesters\Domain\PublicApi\DeleteSemesterRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateSemesterReferenceFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterReferenceHydrator;
use Kcms\Features\Semesters\Presentation\Api\Models\SemestersDone;

/**
 * v1/semesters.delete: deletes a semester.
 */
final readonly class SemestersDeleteController implements OperationHandler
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

        $refused = $this->semesters->deleteSemester($input->id);
        if (null !== $refused) {
            $problem = match (true) {
                $refused instanceof DeleteSemesterDenied => Problem::permissionDenied($refused->principalIsAnonymous),
                $refused instanceof DeleteSemesterRefused => match ($refused) {
                    DeleteSemesterRefused::UnknownSemester => SemestersModel::unknownSemester(),
                    DeleteSemesterRefused::PositionsHeld => SemestersModel::positionsHeldInSemester(),
                    DeleteSemesterRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new SemestersDone());
    }
}
