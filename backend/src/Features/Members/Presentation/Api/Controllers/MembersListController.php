<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MemberSummary;
use Kcms\Features\Members\Presentation\Api\Models;
use Kcms\Features\Members\Presentation\Api\Models\ListRequestHydrator;
use Kcms\Features\Members\Presentation\Api\Models\MemberList;

/**
 * v1/members.list: every member with the status in effect today.
 */
final readonly class MembersListController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        ListRequestHydrator::hydrate($request->jsonObject());

        return Response::model(new MemberList(array_map(
            static fn (MemberSummary $member): Models\MemberSummary => new Models\MemberSummary($member->id, $member->firstName, $member->lastName, $member->currentStatusId, $member->leftAt, $member->diedAt),
            $this->members->members(),
        )));
    }
}
