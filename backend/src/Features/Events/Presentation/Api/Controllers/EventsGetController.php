<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventDenied;
use Kcms\Features\Events\Domain\PublicApi\EventFailure;
use Kcms\Features\Events\Domain\PublicApi\EventRefused;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Presentation\Api\Models\EventReferenceHydrator;
use Kcms\Features\Events\Presentation\Api\Models\HydrateEventReferenceFailure;

/**
 * v1/events.get: one event.
 */
final readonly class EventsGetController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = EventReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateEventReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->event($input->id);
        if ($result instanceof EventFailure) {
            $problem = match (true) {
                $result instanceof EventDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof EventRefused => match ($result) {
                    EventRefused::UnknownEvent => EventsModel::unknownEvent(),
                    EventRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(EventsModel::event($result));
    }
}
