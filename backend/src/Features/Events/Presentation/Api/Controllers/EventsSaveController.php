<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventInput;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\RecurrenceView;
use Kcms\Features\Events\Domain\PublicApi\SaveEventDenied;
use Kcms\Features\Events\Domain\PublicApi\SaveEventFailure;
use Kcms\Features\Events\Domain\PublicApi\SaveEventRefused;
use Kcms\Features\Events\Presentation\Api\Models\EventInputHydrator;
use Kcms\Features\Events\Presentation\Api\Models\HydrateEventInputFailure;

/**
 * v1/events.save: creates or changes an event.
 */
final readonly class EventsSaveController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = EventInputHydrator::hydrate($body);
        if ($input instanceof HydrateEventInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $startsAt = EventsModel::time($input->startsAt);
        $endsAt = EventsModel::time($input->endsAt);
        if (null === $startsAt || null === $endsAt) {
            return Problem::badRequest('The start and the end must be timestamps in RFC 3339 form.')->toResponse();
        }
        $recurrence = $input->recurrence;

        $result = $this->events->saveEvent(new EventInput(
            $input->id,
            $input->title,
            $input->description,
            $input->locationName,
            $input->address,
            $input->dressCode,
            $startsAt,
            $endsAt,
            $input->allDay,
            $input->isPublic,
            $input->obligationId,
            $input->cancelled,
            null === $recurrence ? null : new RecurrenceView($recurrence->frequency, $recurrence->interval, $recurrence->until),
        ));
        if ($result instanceof SaveEventFailure) {
            $problem = match (true) {
                $result instanceof SaveEventDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SaveEventRefused => match ($result) {
                    SaveEventRefused::UnknownEvent => EventsModel::unknownEvent(),
                    SaveEventRefused::TitleMissing => EventsModel::titleMissing(),
                    SaveEventRefused::EndsBeforeStart => EventsModel::endsBeforeStart(),
                    SaveEventRefused::UnknownObligation => EventsModel::unknownObligation(),
                    SaveEventRefused::InvalidRecurrence => EventsModel::invalidRecurrence(),
                    SaveEventRefused::RandomnessFailed => Problem::internalError(),
                    SaveEventRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(EventsModel::event($result));
    }
}
