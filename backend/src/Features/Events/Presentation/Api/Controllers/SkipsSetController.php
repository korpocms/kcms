<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\SetSkippedDenied;
use Kcms\Features\Events\Domain\PublicApi\SetSkippedFailure;
use Kcms\Features\Events\Domain\PublicApi\SetSkippedRefused;
use Kcms\Features\Events\Presentation\Api\Models\HydrateSkipInputFailure;
use Kcms\Features\Events\Presentation\Api\Models\SkipInputHydrator;

/**
 * v1/events.skips.set: skips a date of a series, or takes that back.
 */
final readonly class SkipsSetController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = SkipInputHydrator::hydrate($body);
        if ($input instanceof HydrateSkipInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->setSkipped($input->eventId, $input->date, $input->skipped);
        if ($result instanceof SetSkippedFailure) {
            $problem = match (true) {
                $result instanceof SetSkippedDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SetSkippedRefused => match ($result) {
                    SetSkippedRefused::UnknownEvent => EventsModel::unknownEvent(),
                    SetSkippedRefused::NotRepeating => EventsModel::notRepeating(),
                    SetSkippedRefused::OutsideSeries => EventsModel::outsideSeries(),
                    SetSkippedRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(EventsModel::event($result));
    }
}
