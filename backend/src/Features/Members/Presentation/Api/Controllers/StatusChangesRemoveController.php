<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\RemoveStatusChangeDenied;
use Kcms\Features\Members\Domain\PublicApi\RemoveStatusChangeFailure;
use Kcms\Features\Members\Domain\PublicApi\RemoveStatusChangeRefused;
use Kcms\Features\Members\Presentation\Api\Models\HydrateStatusChangeReferenceFailure;
use Kcms\Features\Members\Presentation\Api\Models\StatusChangeReferenceHydrator;

/**
 * v1/members.statusChanges.remove: removes a status change.
 */
final readonly class StatusChangesRemoveController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = StatusChangeReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateStatusChangeReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $member = $this->members->removeStatusChange($input->memberId, $input->changeId);
        if ($member instanceof RemoveStatusChangeFailure) {
            $problem = match (true) {
                $member instanceof RemoveStatusChangeDenied => Problem::permissionDenied($member->principalIsAnonymous),
                $member instanceof RemoveStatusChangeRefused => match ($member) {
                    RemoveStatusChangeRefused::UnknownMember => MembersModel::unknownMember(),
                    RemoveStatusChangeRefused::LastStatusChange => MembersModel::lastStatusChange(),
                    RemoveStatusChangeRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(MembersModel::member($member));
    }
}
