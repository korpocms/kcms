<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Extensions;

/**
 * The feature that links accounts to members (PRD 005). Only
 * administrators may use the CMS without a member, so Access asks it
 * before an account without one would become active and not an
 * administrator. App implements it with that feature's facade; the call
 * must not check the caller's permissions.
 */
interface MemberLink
{
    #[\NoDiscard]
    public function hasMember(string $userId): bool|HasMemberFailure;
}
