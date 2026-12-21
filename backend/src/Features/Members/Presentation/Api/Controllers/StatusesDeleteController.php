<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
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
        $input = StatusReferenceHydrator::hydrate($request->jsonObject());

        try {
            $this->members->deleteStatus($input->id);

            return Response::model(new MembersDone());
        } catch (MembersFailed $failed) {
            throw MembersModel::problem($failed);
        }
    }
}
