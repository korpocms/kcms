<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsFailure;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\HydratePositionsListRequestFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\PositionList;
use Kcms\Features\Semesters\Presentation\Api\Models\PositionsListRequestHydrator;

/**
 * v1/semesters.positions.list: every position.
 */
final readonly class PositionsListController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PositionsListRequestHydrator::hydrate($body);
        if ($input instanceof HydratePositionsListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $positions = $this->semesters->positions();
        if ($positions instanceof PositionsFailure) {
            $problem = match (true) {
                $positions instanceof PositionsDenied => Problem::permissionDenied($positions->principalIsAnonymous),
                $positions instanceof PositionsUnavailable => match ($positions) {
                    PositionsUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PositionList(array_map(SemestersModel::position(...), $positions)));
    }
}
