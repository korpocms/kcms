<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Extensions;

/**
 * A feature that grants permissions and groups to users, for example
 * through a member's status or the positions the member holds in the
 * current semester (ADR 027, ADR 036). App implements it with that
 * feature's facade; Access asks it whenever it builds a principal, so the
 * call must not check the caller's permissions.
 */
interface PermissionSource
{
    #[\NoDiscard]
    public function grantsFor(string $userId): GrantsForFailure|SourceGrants;
}
