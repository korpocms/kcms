<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFailed;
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
        $input = PositionReferenceHydrator::hydrate($request->jsonObject());

        try {
            $this->semesters->deletePosition($input->id);

            return Response::model(new SemestersDone());
        } catch (SemestersFailed $failed) {
            throw SemestersModel::problem($failed);
        }
    }
}
