<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Presentation\Api\Models\StatusChangeInputHydrator;

/**
 * v1/members.statusChanges.add: records a status change.
 */
final readonly class StatusChangesAddController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $input = StatusChangeInputHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(MembersModel::member($this->members->addStatusChange($input->memberId, $input->statusId, $input->since)));
        } catch (MembersFailed $failed) {
            throw MembersModel::problem($failed);
        }
    }
}
