<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\SetDateCancelledDenied;
use Kcms\Features\Events\Domain\PublicApi\SetDateCancelledFailure;
use Kcms\Features\Events\Domain\PublicApi\SetDateCancelledRefused;
use Kcms\Features\Events\Presentation\Api\Models\CancellationInputHydrator;
use Kcms\Features\Events\Presentation\Api\Models\HydrateCancellationInputFailure;

/**
 * v1/events.cancellations.set: cancels a date of a series, or takes that back.
 */
final readonly class CancellationsSetController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = CancellationInputHydrator::hydrate($body);
        if ($input instanceof HydrateCancellationInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->setDateCancelled($input->eventId, $input->date, $input->cancelled);
        if ($result instanceof SetDateCancelledFailure) {
            $problem = match (true) {
                $result instanceof SetDateCancelledDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SetDateCancelledRefused => match ($result) {
                    SetDateCancelledRefused::UnknownEvent => EventsModel::unknownEvent(),
                    SetDateCancelledRefused::NotRepeating => EventsModel::notRepeating(),
                    SetDateCancelledRefused::OutsideSeries => EventsModel::outsideSeries(),
                    SetDateCancelledRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(EventsModel::event($result));
    }
}
