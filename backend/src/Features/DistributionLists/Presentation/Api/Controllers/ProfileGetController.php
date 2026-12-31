<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\ProfileDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\ProfileFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\ProfileRefused;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListsProfileReferenceHydrator;
use Kcms\Features\DistributionLists\Presentation\Api\Models\HydrateDistributionListsProfileReferenceFailure;

/**
 * v1/distributionLists.profile.get: the Verteiler on a member's profile.
 */
final readonly class ProfileGetController implements OperationHandler
{
    public function __construct(private DistributionListsFacade $lists) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DistributionListsProfileReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateDistributionListsProfileReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $result = $this->lists->profile($input->memberRef);
        if ($result instanceof ProfileFailure) {
            $problem = match (true) {
                $result instanceof ProfileDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ProfileRefused => match ($result) {
                    ProfileRefused::UnknownMember => DistributionListsModel::unknownMember(),
                    ProfileRefused::DatabaseFailed, ProfileRefused::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(DistributionListsModel::profile($result));
    }
}
