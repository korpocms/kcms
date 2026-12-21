<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\AccountChoice as AccountChoiceView;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models\AccountChoice;
use Kcms\Features\Members\Presentation\Api\Models\AccountChoiceList;
use Kcms\Features\Members\Presentation\Api\Models\AccountsListRequestHydrator;

/**
 * v1/members.accounts.list: the accounts a member can be linked to.
 */
final readonly class AccountsListController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        AccountsListRequestHydrator::hydrate($request->jsonObject());

        return Response::model(new AccountChoiceList(array_map(
            static fn (AccountChoiceView $account): AccountChoice => new AccountChoice($account->id, $account->displayName, $account->email, $account->memberId),
            $this->members->accountChoices(),
        )));
    }
}
