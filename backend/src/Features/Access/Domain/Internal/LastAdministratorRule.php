<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Model\AccountProblem;
use Kcms\Features\Access\Domain\Model\AccountRejected;
use Kcms\Features\Access\Domain\Model\User;

/**
 * An installation always keeps one active administrator (ADR 030):
 * the last one can be neither blocked nor lose the Administrator role.
 * The user administration that blocks users and assigns roles checks it
 * before every such change.
 */
final readonly class LastAdministratorRule
{
    /**
     * @param list<User> $administrators the current holders of the Administrator role
     *
     * @throws AccountRejected if the user is the last active administrator
     */
    public function assertMayLoseAdministration(string $userId, array $administrators): void
    {
        $active = array_filter($administrators, static fn (User $user): bool => !$user->blocked);
        $remaining = array_filter($active, static fn (User $user): bool => $user->id !== $userId);
        if (count($remaining) < count($active) && [] === $remaining) {
            throw new AccountRejected(AccountProblem::LastAdministrator);
        }
    }
}
