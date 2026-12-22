<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFailure;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersUnavailable;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateListRequestFailure;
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
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $semesters = $this->semesters->semesters();
        if ($semesters instanceof SemestersFailure) {
            $problem = match (true) {
                $semesters instanceof SemestersDenied => Problem::permissionDenied($semesters->principalIsAnonymous),
                $semesters instanceof SemestersUnavailable => match ($semesters) {
                    SemestersUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new SemesterList(array_map(SemestersModel::semester(...), $semesters)));
    }
}
