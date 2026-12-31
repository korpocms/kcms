<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Domain\PublicApi\RemoveDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\RemoveFailure;
use Kcms\Features\Affiliations\Domain\PublicApi\RemoveRefused;
use Kcms\Features\Affiliations\Domain\PublicApi\RemoveUnavailable;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationReferenceHydrator;
use Kcms\Features\Affiliations\Presentation\Api\Models\HydrateAffiliationReferenceFailure;

/**
 * v1/affiliations.remove: deletes a member's membership in another
 * association.
 */
final readonly class RemoveController implements OperationHandler
{
    public function __construct(private AffiliationsFacade $affiliations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AffiliationReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateAffiliationReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $profile = $this->affiliations->remove($input->memberId, $input->id);
        if ($profile instanceof RemoveFailure) {
            $problem = match (true) {
                $profile instanceof RemoveDenied => Problem::permissionDenied($profile->principalIsAnonymous),
                $profile instanceof RemoveRefused => match ($profile) {
                    RemoveRefused::UnknownMember => AffiliationsModel::unknownMember(),
                    RemoveRefused::UnknownAffiliation => AffiliationsModel::unknownAffiliation(),
                },
                $profile instanceof RemoveUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(AffiliationsModel::profile($profile));
    }
}
