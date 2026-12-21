<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Presentation\Api\Models\StatusChangeReferenceHydrator;

/**
 * v1/members.statusChanges.remove: removes a status change.
 */
final readonly class StatusChangesRemoveController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $input = StatusChangeReferenceHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(MembersModel::member($this->members->removeStatusChange($input->memberId, $input->changeId)));
        } catch (MembersFailed $failed) {
            throw MembersModel::problem($failed);
        }
    }
}
