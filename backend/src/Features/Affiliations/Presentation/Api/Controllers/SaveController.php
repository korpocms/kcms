<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Domain\PublicApi\SaveDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\SaveFailure;
use Kcms\Features\Affiliations\Domain\PublicApi\SaveRefused;
use Kcms\Features\Affiliations\Domain\PublicApi\SaveUnavailable;
use Kcms\Features\Affiliations\Domain\PublicApi\StepRefused;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationInputHydrator;
use Kcms\Features\Affiliations\Presentation\Api\Models\HydrateAffiliationInputFailure;

/**
 * v1/affiliations.save: records or changes a member's membership in
 * another association.
 */
final readonly class SaveController implements OperationHandler
{
    public function __construct(private AffiliationsFacade $affiliations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AffiliationInputHydrator::hydrate($body);
        if ($input instanceof HydrateAffiliationInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $profile = $this->affiliations->save($input->id, $input->memberId, $input->organizationId, $input->endedIn, AffiliationsModel::steps($input->steps));
        if ($profile instanceof SaveFailure) {
            $problem = match (true) {
                $profile instanceof SaveDenied => Problem::permissionDenied($profile->principalIsAnonymous),
                $profile instanceof SaveRefused => match ($profile) {
                    SaveRefused::UnknownMember => AffiliationsModel::unknownMember(),
                    SaveRefused::UnknownOrganization => AffiliationsModel::unknownOrganization(),
                    SaveRefused::AlreadyAffiliated => AffiliationsModel::alreadyAffiliated(),
                    SaveRefused::UnknownAffiliation => AffiliationsModel::unknownAffiliation(),
                    SaveRefused::EndInvalid => AffiliationsModel::endInvalid(),
                    SaveRefused::StepAfterEnd => AffiliationsModel::stepAfterEnd(),
                    SaveRefused::TooManySteps => AffiliationsModel::tooManySteps(),
                },
                $profile instanceof StepRefused => AffiliationsModel::stepRefused($profile),
                $profile instanceof SaveUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(AffiliationsModel::profile($profile));
    }
}
