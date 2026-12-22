<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\SaveMemberDenied;
use Kcms\Features\Members\Domain\PublicApi\SaveMemberFailure;
use Kcms\Features\Members\Domain\PublicApi\SaveMemberRefused;
use Kcms\Features\Members\Presentation\Api\Models\HydrateMemberInputFailure;
use Kcms\Features\Members\Presentation\Api\Models\MemberInputHydrator;

/**
 * v1/members.save: creates or renames a member.
 */
final readonly class MembersSaveController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MemberInputHydrator::hydrate($body);
        if ($input instanceof HydrateMemberInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $member = $this->members->saveMember($input->id, $input->firstName, $input->lastName, $input->status?->statusId, $input->status?->since);
        if ($member instanceof SaveMemberFailure) {
            $problem = match (true) {
                $member instanceof SaveMemberDenied => Problem::permissionDenied($member->principalIsAnonymous),
                $member instanceof SaveMemberRefused => match ($member) {
                    SaveMemberRefused::UnknownMember => MembersModel::unknownMember(),
                    SaveMemberRefused::StatusRequired => MembersModel::statusRequired(),
                    SaveMemberRefused::UnknownStatus => MembersModel::unknownStatus(),
                    SaveMemberRefused::RandomnessFailed => Problem::internalError(),
                    SaveMemberRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(MembersModel::member($member));
    }
}
