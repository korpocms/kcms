<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ProfileUnavailable;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\BierfamilieReferenceHydrator;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\HydrateBierfamilieReferenceFailure;

/**
 * v1/bierfamilie.profile.get: the Bierfamilie section of a member's
 * profile.
 */
final readonly class ProfileGetController implements OperationHandler
{
    public function __construct(private BierfamilieFacade $bierfamilie) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = BierfamilieReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateBierfamilieReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $profile = $this->bierfamilie->profile($input->memberId);
        if ($profile instanceof ProfileFailure) {
            $problem = match (true) {
                $profile instanceof ProfileDenied => Problem::permissionDenied($profile->principalIsAnonymous),
                $profile instanceof ProfileRefused => match ($profile) {
                    ProfileRefused::UnknownMember => BierfamilieModel::unknownMember(),
                },
                $profile instanceof ProfileUnavailable => match ($profile) {
                    ProfileUnavailable::DatabaseFailed, ProfileUnavailable::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(BierfamilieModel::profile($profile));
    }
}
