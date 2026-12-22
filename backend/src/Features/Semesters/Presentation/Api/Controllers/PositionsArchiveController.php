<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFailed;
use Kcms\Features\Semesters\Presentation\Api\Models\PositionArchiveInputHydrator;

/**
 * v1/semesters.positions.archive: archives a position or brings it back.
 */
final readonly class PositionsArchiveController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $input = PositionArchiveInputHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(SemestersModel::position($this->semesters->archivePosition($input->id, $input->isArchived)));
        } catch (SemestersFailed $failed) {
            throw SemestersModel::problem($failed);
        }
    }
}
