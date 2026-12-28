<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * The accounts a member can be linked to. App implements it with the
 * feature that owns accounts, which this feature does not know (ADR 001);
 * that feature may check permissions of its own.
 */
interface AccountDirectory
{
    /**
     * @return AccountsFailure|list<DirectoryAccount> ordered for display
     */
    #[\NoDiscard]
    public function accounts(): AccountsFailure|array;

    /**
     * Whether the account must keep a member: it is active and no
     * administrator (PRD 005). It checks no permission of the caller.
     */
    #[\NoDiscard]
    public function needsMember(string $accountId): bool|NeedsMemberFailure;

    /**
     * Whether the account administers the CMS. It checks no permission of
     * the caller.
     */
    #[\NoDiscard]
    public function isAdministrator(string $accountId): AdministratorFailure|bool;
}
