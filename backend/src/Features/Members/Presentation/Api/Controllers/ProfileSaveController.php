<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\SaveProfileDenied;
use Kcms\Features\Members\Domain\PublicApi\SaveProfileFailure;
use Kcms\Features\Members\Domain\PublicApi\SaveProfileRefused;
use Kcms\Features\Members\Presentation\Api\Models\HydrateMemberProfileInputFailure;
use Kcms\Features\Members\Presentation\Api\Models\MemberProfileInputHydrator;
use Kcms\Features\Members\Presentation\Api\Models\MembersErrorCode;

/**
 * v1/members.profile.save: saves the profile data of a member.
 */
final readonly class ProfileSaveController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MemberProfileInputHydrator::hydrate($body);
        if ($input instanceof HydrateMemberProfileInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $profile = $this->members->saveProfile(
            $input->memberId,
            $input->nickname,
            $input->birthDate,
            $input->birthPlace,
            $input->vita,
            $input->email,
            $input->mobile,
            $input->phone,
            array_map(MembersModel::addressView(...), $input->addresses),
        );
        if ($profile instanceof SaveProfileFailure) {
            $problem = match (true) {
                $profile instanceof SaveProfileDenied => Problem::permissionDenied($profile->principalIsAnonymous),
                $profile instanceof SaveProfileRefused => match ($profile) {
                    SaveProfileRefused::UnknownMember => MembersModel::unknownMember(),
                    SaveProfileRefused::InvalidEmail => MembersModel::profileRejected(MembersErrorCode::InvalidEmail),
                    SaveProfileRefused::InvalidPhone => MembersModel::profileRejected(MembersErrorCode::InvalidPhone),
                    SaveProfileRefused::InvalidBirthDate => MembersModel::profileRejected(MembersErrorCode::InvalidBirthDate),
                    SaveProfileRefused::TooManyAddresses => MembersModel::profileRejected(MembersErrorCode::TooManyAddresses),
                    SaveProfileRefused::InvalidAddress => MembersModel::profileRejected(MembersErrorCode::InvalidAddress),
                    SaveProfileRefused::TooLong => MembersModel::profileRejected(MembersErrorCode::TooLong),
                    SaveProfileRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(MembersModel::profile($profile));
    }
}
