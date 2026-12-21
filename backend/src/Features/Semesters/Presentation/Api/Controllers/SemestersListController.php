<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\ListRequestHydrator;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterList;

/**
 * v1/semesters.list: every semester, newest first.
 */
final readonly class SemestersListController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        ListRequestHydrator::hydrate($request->jsonObject());

        return Response::model(new SemesterList(array_map(SemestersModel::semester(...), $this->semesters->semesters())));
    }
}
