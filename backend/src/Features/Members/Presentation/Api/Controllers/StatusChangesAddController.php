<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\AddStatusChangeDenied;
use Kcms\Features\Members\Domain\PublicApi\AddStatusChangeFailure;
use Kcms\Features\Members\Domain\PublicApi\AddStatusChangeRefused;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models\HydrateStatusChangeInputFailure;
use Kcms\Features\Members\Presentation\Api\Models\StatusChangeInputHydrator;

/**
 * v1/members.statusChanges.add: records a status change.
 */
final readonly class StatusChangesAddController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = StatusChangeInputHydrator::hydrate($body);
        if ($input instanceof HydrateStatusChangeInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $member = $this->members->addStatusChange($input->memberId, $input->statusId, $input->since);
        if ($member instanceof AddStatusChangeFailure) {
            $problem = match (true) {
                $member instanceof AddStatusChangeDenied => Problem::permissionDenied($member->principalIsAnonymous),
                $member instanceof AddStatusChangeRefused => match ($member) {
                    AddStatusChangeRefused::UnknownMember => MembersModel::unknownMember(),
                    AddStatusChangeRefused::UnknownStatus => MembersModel::unknownStatus(),
                    AddStatusChangeRefused::RandomnessFailed => Problem::internalError(),
                    AddStatusChangeRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(MembersModel::member($member));
    }
}
