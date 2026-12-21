<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models\HydrateStatusesListRequestFailure;
use Kcms\Features\Members\Presentation\Api\Models\StatusesListRequestHydrator;
use Kcms\Features\Members\Presentation\Api\Models\StatusList;

/**
 * v1/members.statuses.list: every membership status.
 */
final readonly class StatusesListController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = StatusesListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateStatusesListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        return Response::model(new StatusList(array_map(MembersModel::status(...), $this->members->statuses())));
    }
}
