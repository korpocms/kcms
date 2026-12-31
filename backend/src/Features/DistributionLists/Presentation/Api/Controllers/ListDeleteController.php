<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\DistributionLists\Domain\PublicApi\DeleteDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\DeleteRefused;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListReferenceHydrator;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListsDone;
use Kcms\Features\DistributionLists\Presentation\Api\Models\HydrateDistributionListReferenceFailure;

/**
 * v1/distributionLists.delete: deletes a Verteiler.
 */
final readonly class ListDeleteController implements OperationHandler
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

        $result = $this->lists->delete($input->id);
        if (null !== $result) {
            $problem = match (true) {
                $result instanceof DeleteDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof DeleteRefused => match ($result) {
                    DeleteRefused::UnknownList => DistributionListsModel::unknownList(),
                    DeleteRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new DistributionListsDone());
    }
}
