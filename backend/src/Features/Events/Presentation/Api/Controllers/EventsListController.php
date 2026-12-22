<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventsDenied;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\EventsFailure;
use Kcms\Features\Events\Domain\PublicApi\EventsRefused;
use Kcms\Features\Events\Presentation\Api\Models\EventList;
use Kcms\Features\Events\Presentation\Api\Models\EventsListRequestHydrator;
use Kcms\Features\Events\Presentation\Api\Models\HydrateEventsListRequestFailure;

/**
 * v1/events.list: the events of a semester, all events, or the ones a search finds.
 */
final readonly class EventsListController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = EventsListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateEventsListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->events($input->semesterId, $input->search);
        if ($result instanceof EventsFailure) {
            $problem = match (true) {
                $result instanceof EventsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof EventsRefused => match ($result) {
                    EventsRefused::UnknownSemester => EventsModel::unknownSemester(),
                    EventsRefused::SemestersUnavailable => Problem::internalError(),
                    EventsRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new EventList(array_map(EventsModel::event(...), $result)));
    }
}
