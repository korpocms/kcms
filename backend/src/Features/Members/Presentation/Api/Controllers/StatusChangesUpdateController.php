<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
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

        try {
            return Response::model(MembersModel::member($this->members->updateStatusChange($input->memberId, $input->changeId, $input->statusId, $input->since)));
        } catch (MembersFailed $failed) {
            // Transitional (ADR 037): Members is migrated in a later slice.
            return MembersModel::problem($failed)->toResponse();
        }
    }
}
