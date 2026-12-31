<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Affiliations\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Affiliations\Domain\PublicApi\ProfileUnavailable;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationsReferenceHydrator;
use Kcms\Features\Affiliations\Presentation\Api\Models\HydrateAffiliationsReferenceFailure;

/**
 * v1/affiliations.profile.get: the memberships in other associations on a
 * member's profile.
 */
final readonly class ProfileGetController implements OperationHandler
{
    public function __construct(private AffiliationsFacade $affiliations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AffiliationsReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateAffiliationsReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $profile = $this->affiliations->profile($input->memberId);
        if ($profile instanceof ProfileFailure) {
            $problem = match (true) {
                $profile instanceof ProfileDenied => Problem::permissionDenied($profile->principalIsAnonymous),
                $profile instanceof ProfileRefused => match ($profile) {
                    ProfileRefused::UnknownMember => AffiliationsModel::unknownMember(),
                },
                $profile instanceof ProfileUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(AffiliationsModel::profile($profile));
    }
}
