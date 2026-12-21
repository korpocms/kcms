<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFailed;
use Kcms\Features\Semesters\Presentation\Api\Models\PositionInputHydrator;

/**
 * v1/semesters.positions.save: creates or changes a position.
 */
final readonly class PositionsSaveController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $input = PositionInputHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(SemestersModel::position($this->semesters->savePosition($input->id, $input->displayName, $input->abbreviation, $input->isCharge)));
        } catch (SemestersFailed $failed) {
            throw SemestersModel::problem($failed);
        }
    }
}
