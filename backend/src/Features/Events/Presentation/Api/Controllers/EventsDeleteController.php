<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\DeleteEventDenied;
use Kcms\Features\Events\Domain\PublicApi\DeleteEventRefused;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Presentation\Api\Models\EventReferenceHydrator;
use Kcms\Features\Events\Presentation\Api\Models\EventsDone;
use Kcms\Features\Events\Presentation\Api\Models\HydrateEventReferenceFailure;

/**
 * v1/events.delete: deletes an event or a whole series.
 */
final readonly class EventsDeleteController implements OperationHandler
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

        $result = $this->events->deleteEvent($input->id);
        if (null !== $result) {
            $problem = match (true) {
                $result instanceof DeleteEventDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof DeleteEventRefused => match ($result) {
                    DeleteEventRefused::UnknownEvent => EventsModel::unknownEvent(),
                    DeleteEventRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new EventsDone());
    }
}
