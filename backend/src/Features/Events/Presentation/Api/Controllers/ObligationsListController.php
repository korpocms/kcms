<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\ObligationsDenied;
use Kcms\Features\Events\Domain\PublicApi\ObligationsFailure;
use Kcms\Features\Events\Domain\PublicApi\ObligationsUnavailable;
use Kcms\Features\Events\Presentation\Api\Models\HydrateObligationsListRequestFailure;
use Kcms\Features\Events\Presentation\Api\Models\ObligationList;
use Kcms\Features\Events\Presentation\Api\Models\ObligationsListRequestHydrator;

/**
 * v1/events.obligations.list: the Verbindlichkeiten.
 */
final readonly class ObligationsListController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ObligationsListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateObligationsListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->obligations();
        if ($result instanceof ObligationsFailure) {
            $problem = match (true) {
                $result instanceof ObligationsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ObligationsUnavailable => match ($result) {
                    ObligationsUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new ObligationList(array_map(EventsModel::obligation(...), $result)));
    }
}
