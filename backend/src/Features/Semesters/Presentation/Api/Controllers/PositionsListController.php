<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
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
        PositionsListRequestHydrator::hydrate($request->jsonObject());

        return Response::model(new PositionList(array_map(SemestersModel::position(...), $this->semesters->positions())));
    }
}
