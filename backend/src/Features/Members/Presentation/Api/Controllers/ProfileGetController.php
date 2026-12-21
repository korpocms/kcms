<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Presentation\Api\Models\ProfileReferenceHydrator;

/**
 * v1/members.profile.get: the frame of a member's profile page.
 */
final readonly class ProfileGetController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $input = ProfileReferenceHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(MembersModel::profile($this->members->profile($input->id)));
        } catch (MembersFailed $failed) {
            throw MembersModel::problem($failed);
        }
    }
}
