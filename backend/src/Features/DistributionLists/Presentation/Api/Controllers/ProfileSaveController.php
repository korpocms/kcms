<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\SaveChoiceDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\SaveChoiceFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\SaveChoiceRefused;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListsProfileInputHydrator;
use Kcms\Features\DistributionLists\Presentation\Api\Models\HydrateDistributionListsProfileInputFailure;

/**
 * v1/distributionLists.profile.save: the own member joins or leaves a
 * Verteiler.
 */
final readonly class ProfileSaveController implements OperationHandler
{
    public function __construct(private DistributionListsFacade $lists) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DistributionListsProfileInputHydrator::hydrate($body);
        if ($input instanceof HydrateDistributionListsProfileInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $result = $this->lists->saveChoice($input->memberRef, $input->listId, $input->on);
        if ($result instanceof SaveChoiceFailure) {
            $problem = match (true) {
                $result instanceof SaveChoiceDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SaveChoiceRefused => match ($result) {
                    SaveChoiceRefused::UnknownMember => DistributionListsModel::unknownMember(),
                    SaveChoiceRefused::UnknownList => DistributionListsModel::unknownList(),
                    SaveChoiceRefused::ChoiceNotAllowed => DistributionListsModel::choiceNotAllowed(),
                    SaveChoiceRefused::DatabaseFailed, SaveChoiceRefused::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(DistributionListsModel::profile($result));
    }
}
