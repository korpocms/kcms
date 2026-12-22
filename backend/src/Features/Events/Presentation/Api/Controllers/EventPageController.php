<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventPageDenied;
use Kcms\Features\Events\Domain\PublicApi\EventPageFailure;
use Kcms\Features\Events\Domain\PublicApi\EventPageRefused;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Presentation\Api\Models\EventPageRequestHydrator;
use Kcms\Features\Events\Presentation\Api\Models\HydrateEventPageRequestFailure;

/**
 * v1/events.page: the page of an event the caller sees.
 */
final readonly class EventPageController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = EventPageRequestHydrator::hydrate($body);
        if ($input instanceof HydrateEventPageRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->eventPage($input->slug);
        if ($result instanceof EventPageFailure) {
            $problem = match (true) {
                $result instanceof EventPageDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof EventPageRefused => match ($result) {
                    EventPageRefused::UnknownEvent => EventsModel::unknownEvent(),
                    EventPageRefused::TooManyOccurrences => Problem::internalError(),
                    EventPageRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(EventsModel::page($result));
    }
}
