<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\SaveDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\SaveFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\SaveRefused;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListInputHydrator;
use Kcms\Features\DistributionLists\Presentation\Api\Models\HydrateDistributionListInputFailure;

/**
 * v1/distributionLists.save: creates or changes a Verteiler.
 */
final readonly class ListSaveController implements OperationHandler
{
    public function __construct(private DistributionListsFacade $lists) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DistributionListInputHydrator::hydrate($body);
        if ($input instanceof HydrateDistributionListInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->lists->save($input->id, DistributionListsModel::input($input));
        if ($result instanceof SaveFailure) {
            $problem = match (true) {
                $result instanceof SaveDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SaveRefused => match ($result) {
                    SaveRefused::NameEmpty => DistributionListsModel::nameEmpty(),
                    SaveRefused::NameTaken => DistributionListsModel::nameTaken(),
                    SaveRefused::UnknownList => DistributionListsModel::unknownList(),
                    SaveRefused::RandomnessFailed, SaveRefused::DatabaseFailed, SaveRefused::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(DistributionListsModel::details($result));
    }
}
