<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\MemberChoice;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateMembersListRequestFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\MemberChoiceList;
use Kcms\Features\Semesters\Presentation\Api\Models\MemberChoiceListMembersItem;
use Kcms\Features\Semesters\Presentation\Api\Models\MembersListRequestHydrator;

/**
 * v1/semesters.members.list: the members to choose from.
 */
final readonly class MembersListController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MembersListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateMembersListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        return Response::model(new MemberChoiceList(array_map(
            static fn (MemberChoice $member): MemberChoiceListMembersItem => new MemberChoiceListMembersItem($member->id, $member->name),
            $this->semesters->memberChoices(),
        )));
    }
}
