<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\UpdateStatusChangeDenied;
use Kcms\Features\Members\Domain\PublicApi\UpdateStatusChangeFailure;
use Kcms\Features\Members\Domain\PublicApi\UpdateStatusChangeRefused;
use Kcms\Features\Members\Presentation\Api\Models\HydrateStatusChangeUpdateFailure;
use Kcms\Features\Members\Presentation\Api\Models\StatusChangeUpdateHydrator;

/**
 * v1/members.statusChanges.update: corrects a recorded status change.
 */
final readonly class StatusChangesUpdateController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = StatusChangeUpdateHydrator::hydrate($body);
        if ($input instanceof HydrateStatusChangeUpdateFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $member = $this->members->updateStatusChange($input->memberId, $input->changeId, $input->statusId, $input->since);
        if ($member instanceof UpdateStatusChangeFailure) {
            $problem = match (true) {
                $member instanceof UpdateStatusChangeDenied => Problem::permissionDenied($member->principalIsAnonymous),
                $member instanceof UpdateStatusChangeRefused => match ($member) {
                    UpdateStatusChangeRefused::UnknownMember => MembersModel::unknownMember(),
                    UpdateStatusChangeRefused::UnknownStatus => MembersModel::unknownStatus(),
                    UpdateStatusChangeRefused::StatusChangeDateTaken => MembersModel::statusChangeDateTaken(),
                    UpdateStatusChangeRefused::UnknownStatusChange => MembersModel::unknownStatusChange(),
                    UpdateStatusChangeRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(MembersModel::member($member));
    }
}
