<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\SemesterChoice;
use Kcms\Features\Events\Domain\PublicApi\SemestersDenied;
use Kcms\Features\Events\Domain\PublicApi\SemestersFailure;
use Kcms\Features\Events\Domain\PublicApi\SemestersUnavailable;
use Kcms\Features\Events\Presentation\Api\Models\EventSemesterList;
use Kcms\Features\Events\Presentation\Api\Models\EventSemesterListSemestersItem;
use Kcms\Features\Events\Presentation\Api\Models\HydrateSemestersListRequestFailure;
use Kcms\Features\Events\Presentation\Api\Models\SemestersListRequestHydrator;

/**
 * v1/events.semesters.list: the semesters to filter events by.
 */
final readonly class SemestersListController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = SemestersListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateSemestersListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->semesters();
        if ($result instanceof SemestersFailure) {
            $problem = match (true) {
                $result instanceof SemestersDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SemestersUnavailable => match ($result) {
                    SemestersUnavailable::Failed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new EventSemesterList(
            array_map(static fn (SemesterChoice $semester): EventSemesterListSemestersItem => new EventSemesterListSemestersItem($semester->id, $semester->displayName, $semester->startsOn, $semester->endsOn), $result->semesters),
            $result->currentId,
            $result->timeZone,
        ));
    }
}
