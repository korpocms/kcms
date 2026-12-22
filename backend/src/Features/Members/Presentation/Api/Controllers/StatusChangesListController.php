<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MemberStatusChange;
use Kcms\Features\Members\Domain\PublicApi\StatusChangesBetweenDenied;
use Kcms\Features\Members\Domain\PublicApi\StatusChangesBetweenFailure;
use Kcms\Features\Members\Domain\PublicApi\StatusChangesBetweenUnavailable;
use Kcms\Features\Members\Presentation\Api\Models\HydrateStatusChangeRangeFailure;
use Kcms\Features\Members\Presentation\Api\Models\StatusChangeFeed;
use Kcms\Features\Members\Presentation\Api\Models\StatusChangeFeedChangesItem;
use Kcms\Features\Members\Presentation\Api\Models\StatusChangeRangeHydrator;

/**
 * v1/members.statusChanges.list: the status changes of all members in a
 * range, for every logged-in user.
 */
final readonly class StatusChangesListController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = StatusChangeRangeHydrator::hydrate($body);
        if ($input instanceof HydrateStatusChangeRangeFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $changes = $this->members->statusChangesBetween($input->from, $input->to);
        if ($changes instanceof StatusChangesBetweenFailure) {
            $problem = match (true) {
                $changes instanceof StatusChangesBetweenDenied => Problem::permissionDenied($changes->principalIsAnonymous),
                $changes instanceof StatusChangesBetweenUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(new StatusChangeFeed(array_map(
            static fn (MemberStatusChange $change): StatusChangeFeedChangesItem => new StatusChangeFeedChangesItem($change->memberId, $change->memberName, $change->statusName, $change->statusRank, $change->since),
            $changes,
        )));
    }
}
