<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\ReorderStatusesDenied;
use Kcms\Features\Members\Domain\PublicApi\ReorderStatusesFailure;
use Kcms\Features\Members\Domain\PublicApi\ReorderStatusesUnavailable;
use Kcms\Features\Members\Presentation\Api\Models\HydrateStatusOrderFailure;
use Kcms\Features\Members\Presentation\Api\Models\StatusList;
use Kcms\Features\Members\Presentation\Api\Models\StatusOrderHydrator;

/**
 * v1/members.statuses.reorder: puts the statuses in a new order.
 */
final readonly class StatusesReorderController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $order = StatusOrderHydrator::hydrate($body);
        if ($order instanceof HydrateStatusOrderFailure) {
            return Problem::fromViolations($order->violations)->toResponse();
        }

        $statuses = $this->members->reorderStatuses($order->ids);
        if ($statuses instanceof ReorderStatusesFailure) {
            $problem = match (true) {
                $statuses instanceof ReorderStatusesDenied => Problem::permissionDenied($statuses->principalIsAnonymous),
                $statuses instanceof ReorderStatusesUnavailable => match ($statuses) {
                    ReorderStatusesUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new StatusList(array_map(MembersModel::status(...), $statuses)));
    }
}
