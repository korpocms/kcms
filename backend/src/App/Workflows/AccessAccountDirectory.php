<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccountSummariesDenied;
use Kcms\Features\Access\Domain\PublicApi\AccountSummariesFailure;
use Kcms\Features\Access\Domain\PublicApi\AccountSummariesUnavailable;
use Kcms\Features\Access\Domain\PublicApi\AccountSummary;
use Kcms\Features\Access\Domain\PublicApi\AdministratorFailure as AccessAdministratorFailure;
use Kcms\Features\Access\Domain\PublicApi\NeedsMemberFailure as AccessNeedsMemberFailure;
use Kcms\Features\Members\Domain\Extensions\AccountDirectory;
use Kcms\Features\Members\Domain\Extensions\AccountsDenied;
use Kcms\Features\Members\Domain\Extensions\AccountsFailure;
use Kcms\Features\Members\Domain\Extensions\AccountsUnavailable;
use Kcms\Features\Members\Domain\Extensions\AdministratorFailure;
use Kcms\Features\Members\Domain\Extensions\DirectoryAccount;
use Kcms\Features\Members\Domain\Extensions\NeedsMemberFailure;

/**
 * The accounts of the Access feature for the Members feature. Reading them
 * needs access.users.view, so listing and linking accounts on the member
 * page need that permission too.
 */
final readonly class AccessAccountDirectory implements AccountDirectory
{
    public function __construct(private AccessFacade $access) {}

    #[\NoDiscard]
    public function accounts(): AccountsFailure|array
    {
        $accounts = $this->access->accountSummaries();
        if ($accounts instanceof AccountSummariesFailure) {
            return match (true) {
                $accounts instanceof AccountSummariesDenied => new AccountsDenied($accounts->principalIsAnonymous),
                $accounts instanceof AccountSummariesUnavailable => AccountsUnavailable::Failed,
            };
        }

        return array_map(
            static fn (AccountSummary $account): DirectoryAccount => new DirectoryAccount($account->id, $account->displayName, $account->email),
            $accounts,
        );
    }

    #[\NoDiscard]
    public function needsMember(string $accountId): bool|NeedsMemberFailure
    {
        $needs = $this->access->needsMember($accountId);

        return $needs instanceof AccessNeedsMemberFailure ? NeedsMemberFailure::Unavailable : $needs;
    }

    #[\NoDiscard]
    public function isAdministrator(string $accountId): AdministratorFailure|bool
    {
        $administrator = $this->access->isAdministrator($accountId);

        return $administrator instanceof AccessAdministratorFailure ? AdministratorFailure::Unavailable : $administrator;
    }
}
