<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Presentation\Api\Models\AccountLinkHydrator;

/**
 * v1/members.account.set: links an account to a member or removes the link.
 */
final readonly class AccountSetController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $input = AccountLinkHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(MembersModel::member($this->members->linkAccount($input->memberId, $input->accountId)));
        } catch (MembersFailed $failed) {
            throw MembersModel::problem($failed);
        }
    }
}
