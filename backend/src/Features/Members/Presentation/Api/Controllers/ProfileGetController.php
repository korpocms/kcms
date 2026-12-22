<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Members\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Members\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Members\Presentation\Api\Models\HydrateProfileReferenceFailure;
use Kcms\Features\Members\Presentation\Api\Models\ProfileReferenceHydrator;

/**
 * v1/members.profile.get: the frame of a member's profile page.
 */
final readonly class ProfileGetController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ProfileReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateProfileReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $profile = $this->members->profile($input->id);
        if ($profile instanceof ProfileFailure) {
            $problem = match (true) {
                $profile instanceof ProfileDenied => Problem::permissionDenied($profile->principalIsAnonymous),
                $profile instanceof ProfileRefused => match ($profile) {
                    ProfileRefused::NoOwnMember => MembersModel::noOwnMember(),
                    ProfileRefused::UnknownMember => MembersModel::unknownMember(),
                    ProfileRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(MembersModel::profile($profile));
    }
}
