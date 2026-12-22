<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\DeleteMemberDenied;
use Kcms\Features\Members\Domain\PublicApi\DeleteMemberRefused;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models\HydrateMemberReferenceFailure;
use Kcms\Features\Members\Presentation\Api\Models\MemberReferenceHydrator;
use Kcms\Features\Members\Presentation\Api\Models\MembersDone;

/**
 * v1/members.delete: deletes a member.
 */
final readonly class MembersDeleteController implements OperationHandler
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

        $refused = $this->members->deleteMember($input->id);
        if (null !== $refused) {
            $problem = match (true) {
                $refused instanceof DeleteMemberDenied => Problem::permissionDenied($refused->principalIsAnonymous),
                $refused instanceof DeleteMemberRefused => match ($refused) {
                    DeleteMemberRefused::UnknownMember => MembersModel::unknownMember(),
                    DeleteMemberRefused::AccountNeedsMember => MembersModel::accountNeedsMember(),
                    DeleteMemberRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new MembersDone());
    }
}
