<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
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
        $order = StatusOrderHydrator::hydrate($request->jsonObject());

        return Response::model(new StatusList(array_map(MembersModel::status(...), $this->members->reorderStatuses($order->ids))));
    }
}
