<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\OccurrencesDenied;
use Kcms\Features\Events\Domain\PublicApi\OccurrenceSemester as OccurrenceSemesterView;
use Kcms\Features\Events\Domain\PublicApi\OccurrencesFailure;
use Kcms\Features\Events\Domain\PublicApi\OccurrencesRefused;
use Kcms\Features\Events\Presentation\Api\Models\DayRangeHydrator;
use Kcms\Features\Events\Presentation\Api\Models\HydrateDayRangeFailure;
use Kcms\Features\Events\Presentation\Api\Models\OccurrenceList;
use Kcms\Features\Events\Presentation\Api\Models\OccurrenceSemester;

/**
 * v1/events.occurrences: the dates of the events the caller sees in a range of days.
 */
final readonly class OccurrencesController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DayRangeHydrator::hydrate($body);
        if ($input instanceof HydrateDayRangeFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->occurrences($input->from, $input->to);
        if ($result instanceof OccurrencesFailure) {
            $problem = match (true) {
                $result instanceof OccurrencesDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof OccurrencesRefused => match ($result) {
                    OccurrencesRefused::InvalidRange => EventsModel::invalidRange(),
                    OccurrencesRefused::TooManyOccurrences => Problem::internalError(),
                    OccurrencesRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new OccurrenceList(
            array_map(EventsModel::occurrence(...), $result->occurrences),
            $result->timeZone,
            $result->canSeeInternal,
            $result->canManage,
            array_map(static fn (OccurrenceSemesterView $semester): OccurrenceSemester => new OccurrenceSemester($semester->displayName, $semester->startsOn, $semester->endsOn), $result->semesters),
            $result->firstDay,
            $result->lastDay,
        ));
    }
}
