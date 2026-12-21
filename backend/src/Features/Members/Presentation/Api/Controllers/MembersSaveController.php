<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Presentation\Api\Models\MemberInputHydrator;

/**
 * v1/members.save: creates or renames a member.
 */
final readonly class MembersSaveController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $input = MemberInputHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(MembersModel::member($this->members->saveMember($input->id, $input->firstName, $input->lastName)));
        } catch (MembersFailed $failed) {
            throw MembersModel::problem($failed);
        }
    }
}
