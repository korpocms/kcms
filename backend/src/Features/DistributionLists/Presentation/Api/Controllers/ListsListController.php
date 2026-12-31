<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListsDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListsFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListsUnavailable;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListsOverview;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListsRequestHydrator;
use Kcms\Features\DistributionLists\Presentation\Api\Models\HydrateDistributionListsRequestFailure;

/**
 * v1/distributionLists.list: every Verteiler with its number of members.
 */
final readonly class ListsListController implements OperationHandler
{
    public function __construct(private DistributionListsFacade $lists) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DistributionListsRequestHydrator::hydrate($body);
        if ($input instanceof HydrateDistributionListsRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->lists->lists();
        if ($result instanceof ListsFailure) {
            $problem = match (true) {
                $result instanceof ListsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ListsUnavailable => match ($result) {
                    ListsUnavailable::DatabaseFailed, ListsUnavailable::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new DistributionListsOverview(array_map(DistributionListsModel::summary(...), $result)));
    }
}
