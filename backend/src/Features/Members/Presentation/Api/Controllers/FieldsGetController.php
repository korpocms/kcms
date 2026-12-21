<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Presentation\Api\Models\MemberFieldGroupList;
use Kcms\Features\Members\Presentation\Api\Models\MemberReferenceHydrator;

/**
 * v1/members.fields.get: the fields other features keep about a member.
 */
final readonly class FieldsGetController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $input = MemberReferenceHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(new MemberFieldGroupList(array_map(MembersModel::fieldGroup(...), $this->members->memberFields($input->id))));
        } catch (MembersFailed $failed) {
            throw MembersModel::problem($failed);
        }
    }
}
