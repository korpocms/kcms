<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\AccountChoice as AccountChoiceView;
use Kcms\Features\Members\Domain\PublicApi\AccountChoicesDenied;
use Kcms\Features\Members\Domain\PublicApi\AccountChoicesFailure;
use Kcms\Features\Members\Domain\PublicApi\AccountChoicesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models\AccountChoice;
use Kcms\Features\Members\Presentation\Api\Models\AccountChoiceList;
use Kcms\Features\Members\Presentation\Api\Models\AccountsListRequestHydrator;
use Kcms\Features\Members\Presentation\Api\Models\HydrateAccountsListRequestFailure;

/**
 * v1/members.accounts.list: the accounts a member can be linked to.
 */
final readonly class AccountsListController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AccountsListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateAccountsListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $accounts = $this->members->accountChoices();
        if ($accounts instanceof AccountChoicesFailure) {
            $problem = match (true) {
                $accounts instanceof AccountChoicesDenied => Problem::permissionDenied($accounts->principalIsAnonymous),
                $accounts instanceof AccountChoicesUnavailable => match ($accounts) {
                    AccountChoicesUnavailable::AccountsUnavailable => Problem::internalError(),
                    AccountChoicesUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new AccountChoiceList(array_map(
            static fn (AccountChoiceView $account): AccountChoice => new AccountChoice($account->id, $account->displayName, $account->email, $account->memberId),
            $accounts,
        )));
    }
}
