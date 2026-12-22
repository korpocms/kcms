<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Extensions;

/**
 * A feature that keeps the permissions of some of its groups from being
 * changed, for example those of an archived position (PRD 005). App
 * implements it with that feature's facade; Access asks it before it
 * changes a group's permissions, so the call must not check the caller's
 * permissions.
 */
interface GroupLock
{
    /**
     * @param string $groupReference in the form <feature>.<kind>:<id> (ADR 036)
     */
    #[\NoDiscard]
    public function isLocked(string $groupReference): bool|IsLockedFailure;
}
