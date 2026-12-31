<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListRefused;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListReferenceHydrator;
use Kcms\Features\DistributionLists\Presentation\Api\Models\HydrateDistributionListReferenceFailure;

/**
 * v1/distributionLists.get: a Verteiler with its rules and members.
 */
final readonly class ListGetController implements OperationHandler
{
    public function __construct(private DistributionListsFacade $lists) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DistributionListReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateDistributionListReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->lists->list($input->id);
        if ($result instanceof ListFailure) {
            $problem = match (true) {
                $result instanceof ListDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ListRefused => match ($result) {
                    ListRefused::UnknownList => DistributionListsModel::unknownList(),
                    ListRefused::DatabaseFailed, ListRefused::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(DistributionListsModel::details($result));
    }
}
