<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MemberDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberFailure;
use Kcms\Features\Members\Domain\PublicApi\MemberRefused;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models\HydrateMemberReferenceFailure;
use Kcms\Features\Members\Presentation\Api\Models\MemberReferenceHydrator;

/**
 * v1/members.get: a member with its status changes.
 */
final readonly class MembersGetController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MemberReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateMemberReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $member = $this->members->member($input->id);
        if ($member instanceof MemberFailure) {
            $problem = match (true) {
                $member instanceof MemberDenied => Problem::permissionDenied($member->principalIsAnonymous),
                $member instanceof MemberRefused => match ($member) {
                    MemberRefused::UnknownMember => MembersModel::unknownMember(),
                    MemberRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(MembersModel::member($member));
    }
}
