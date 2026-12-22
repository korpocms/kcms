<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\ReorderObligationsDenied;
use Kcms\Features\Events\Domain\PublicApi\ReorderObligationsFailure;
use Kcms\Features\Events\Domain\PublicApi\ReorderObligationsUnavailable;
use Kcms\Features\Events\Presentation\Api\Models\HydrateObligationOrderFailure;
use Kcms\Features\Events\Presentation\Api\Models\ObligationList;
use Kcms\Features\Events\Presentation\Api\Models\ObligationOrderHydrator;

/**
 * v1/events.obligations.reorder: orders the Verbindlichkeiten.
 */
final readonly class ObligationsReorderController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ObligationOrderHydrator::hydrate($body);
        if ($input instanceof HydrateObligationOrderFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->reorderObligations($input->ids);
        if ($result instanceof ReorderObligationsFailure) {
            $problem = match (true) {
                $result instanceof ReorderObligationsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ReorderObligationsUnavailable => match ($result) {
                    ReorderObligationsUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new ObligationList(array_map(EventsModel::obligation(...), $result)));
    }
}
