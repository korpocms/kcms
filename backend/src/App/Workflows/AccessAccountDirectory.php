<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\UserAccount;
use Kcms\Features\Members\Domain\Extensions\AccountDirectory;
use Kcms\Features\Members\Domain\Extensions\DirectoryAccount;

/**
 * The accounts of the Access feature for the Members feature. Reading them
 * needs access.users.manage, so linking an account to a member needs that
 * permission too.
 */
final readonly class AccessAccountDirectory implements AccountDirectory
{
    public function __construct(private AccessFacade $access) {}

    public function accounts(): array
    {
        return array_map(
            static fn (UserAccount $account): DirectoryAccount => new DirectoryAccount($account->id, $account->displayName, $account->email),
            $this->access->users(),
        );
    }
}
