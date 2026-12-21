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
}
