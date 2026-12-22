<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\DeleteStatusDenied;
use Kcms\Features\Members\Domain\PublicApi\DeleteStatusRefused;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models\HydrateStatusReferenceFailure;
use Kcms\Features\Members\Presentation\Api\Models\MembersDone;
use Kcms\Features\Members\Presentation\Api\Models\StatusReferenceHydrator;

/**
 * v1/members.statuses.delete: deletes an unused status.
 */
final readonly class StatusesDeleteController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = StatusReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateStatusReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $refused = $this->members->deleteStatus($input->id);
        if (null !== $refused) {
            $problem = match (true) {
                $refused instanceof DeleteStatusDenied => Problem::permissionDenied($refused->principalIsAnonymous),
                $refused instanceof DeleteStatusRefused => match ($refused) {
                    DeleteStatusRefused::UnknownStatus => MembersModel::unknownStatus(),
                    DeleteStatusRefused::StatusInUse => MembersModel::statusInUse(),
                    DeleteStatusRefused::ListenerFailed, DeleteStatusRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new MembersDone());
    }
}
