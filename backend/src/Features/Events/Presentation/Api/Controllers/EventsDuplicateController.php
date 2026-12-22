<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\DuplicateEventDenied;
use Kcms\Features\Events\Domain\PublicApi\DuplicateEventFailure;
use Kcms\Features\Events\Domain\PublicApi\DuplicateEventRefused;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Presentation\Api\Models\EventReferenceHydrator;
use Kcms\Features\Events\Presentation\Api\Models\HydrateEventReferenceFailure;

/**
 * v1/events.duplicate: copies an event.
 */
final readonly class EventsDuplicateController implements OperationHandler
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

        $result = $this->events->duplicateEvent($input->id);
        if ($result instanceof DuplicateEventFailure) {
            $problem = match (true) {
                $result instanceof DuplicateEventDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof DuplicateEventRefused => match ($result) {
                    DuplicateEventRefused::UnknownEvent => EventsModel::unknownEvent(),
                    DuplicateEventRefused::RandomnessFailed => Problem::internalError(),
                    DuplicateEventRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(EventsModel::event($result));
    }
}
