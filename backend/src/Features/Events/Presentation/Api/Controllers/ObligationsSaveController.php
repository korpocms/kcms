<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\SaveObligationDenied;
use Kcms\Features\Events\Domain\PublicApi\SaveObligationFailure;
use Kcms\Features\Events\Domain\PublicApi\SaveObligationRefused;
use Kcms\Features\Events\Presentation\Api\Models\HydrateObligationInputFailure;
use Kcms\Features\Events\Presentation\Api\Models\ObligationInputHydrator;

/**
 * v1/events.obligations.save: creates or changes a Verbindlichkeit.
 */
final readonly class ObligationsSaveController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ObligationInputHydrator::hydrate($body);
        if ($input instanceof HydrateObligationInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->saveObligation($input->id, $input->displayName, $input->abbreviation);
        if ($result instanceof SaveObligationFailure) {
            $problem = match (true) {
                $result instanceof SaveObligationDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SaveObligationRefused => match ($result) {
                    SaveObligationRefused::UnknownObligation => EventsModel::unknownObligation(),
                    SaveObligationRefused::RandomnessFailed => Problem::internalError(),
                    SaveObligationRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(EventsModel::obligation($result));
    }
}
