<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\ReorderPositionsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\ReorderPositionsFailure;
use Kcms\Features\Semesters\Domain\PublicApi\ReorderPositionsUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\HydratePositionOrderFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\PositionList;
use Kcms\Features\Semesters\Presentation\Api\Models\PositionOrderHydrator;

/**
 * v1/semesters.positions.reorder: puts the positions in a new order.
 */
final readonly class PositionsReorderController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $order = PositionOrderHydrator::hydrate($body);
        if ($order instanceof HydratePositionOrderFailure) {
            return Problem::fromViolations($order->violations)->toResponse();
        }

        $positions = $this->semesters->reorderPositions($order->ids);
        if ($positions instanceof ReorderPositionsFailure) {
            $problem = match (true) {
                $positions instanceof ReorderPositionsDenied => Problem::permissionDenied($positions->principalIsAnonymous),
                $positions instanceof ReorderPositionsUnavailable => match ($positions) {
                    ReorderPositionsUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PositionList(array_map(SemestersModel::position(...), $positions)));
    }
}
