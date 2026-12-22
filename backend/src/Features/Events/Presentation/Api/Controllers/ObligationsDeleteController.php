<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\DeleteObligationDenied;
use Kcms\Features\Events\Domain\PublicApi\DeleteObligationRefused;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Presentation\Api\Models\EventsDone;
use Kcms\Features\Events\Presentation\Api\Models\HydrateObligationReferenceFailure;
use Kcms\Features\Events\Presentation\Api\Models\ObligationReferenceHydrator;

/**
 * v1/events.obligations.delete: deletes a Verbindlichkeit no event uses.
 */
final readonly class ObligationsDeleteController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ObligationReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateObligationReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->deleteObligation($input->id);
        if (null !== $result) {
            $problem = match (true) {
                $result instanceof DeleteObligationDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof DeleteObligationRefused => match ($result) {
                    DeleteObligationRefused::UnknownObligation => EventsModel::unknownObligation(),
                    DeleteObligationRefused::InUse => EventsModel::obligationInUse(),
                    DeleteObligationRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new EventsDone());
    }
}
