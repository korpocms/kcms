<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Domain\PublicApi\AccountSummariesDenied;
use Kcms\Features\Access\Domain\PublicApi\AccountSummariesFailure;
use Kcms\Features\Access\Domain\PublicApi\AccountSummariesUnavailable;
use Kcms\Features\Access\Domain\PublicApi\AccountSummary;
use Kcms\Features\Members\Domain\Extensions\AccountDirectory;
use Kcms\Features\Members\Domain\Extensions\DirectoryAccount;

/**
 * The accounts of the Access feature for the Members feature. Reading them
 * needs access.users.view, so listing and linking accounts on the member
 * page need that permission too.
 */
final readonly class AccessAccountDirectory implements AccountDirectory
{
    public function __construct(private AccessFacade $access) {}

    public function accounts(): array
    {
        $accounts = $this->access->accountSummaries();
        if ($accounts instanceof AccountSummariesFailure) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw match (true) {
                $accounts instanceof AccountSummariesDenied => new AuthorizationFailed(AccessPermission::ViewUsers->permissionName(), $accounts->principalIsAnonymous),
                $accounts instanceof AccountSummariesUnavailable => new \RuntimeException(sprintf('Cannot list the accounts: %s.', $accounts->name)),
            };
        }

        return array_map(
            static fn (AccountSummary $account): DirectoryAccount => new DirectoryAccount($account->id, $account->displayName, $account->email),
            $accounts,
        );
    }
}
