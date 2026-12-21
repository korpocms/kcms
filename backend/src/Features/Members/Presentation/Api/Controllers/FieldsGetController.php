<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MemberFieldsDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberFieldsFailure;
use Kcms\Features\Members\Domain\PublicApi\MemberFieldsRefused;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models\HydrateMemberReferenceFailure;
use Kcms\Features\Members\Presentation\Api\Models\MemberFieldGroupList;
use Kcms\Features\Members\Presentation\Api\Models\MemberReferenceHydrator;

/**
 * v1/members.fields.get: the fields other features keep about a member.
 */
final readonly class FieldsGetController implements OperationHandler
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

        $groups = $this->members->memberFields($input->id);
        if ($groups instanceof MemberFieldsFailure) {
            $problem = match (true) {
                $groups instanceof MemberFieldsDenied => Problem::permissionDenied($groups->principalIsAnonymous),
                $groups instanceof MemberFieldsRefused => match ($groups) {
                    MemberFieldsRefused::UnknownMember => MembersModel::unknownMember(),
                    MemberFieldsRefused::DatabaseFailed => Problem::internalError(),
                    MemberFieldsRefused::FieldsUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new MemberFieldGroupList(array_map(MembersModel::fieldGroup(...), $groups)));
    }
}
