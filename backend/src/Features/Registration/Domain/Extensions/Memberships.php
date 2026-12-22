<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

/**
 * The members a request's account belongs to. The implementation checks
 * the caller's permissions: to see members, to create one, or to change
 * an existing one by linking it.
 */
interface Memberships
{
    /**
     * @return list<MemberChoice>|MembersFailure the members without an account, which a new account can be linked to
     */
    #[\NoDiscard]
    public function members(): array|MembersFailure;

    /**
     * Creates a member and links the account to it.
     */
    #[\NoDiscard]
    public function createMember(string $firstName, string $lastName, string $accountId): ?CreateMemberFailure;

    /**
     * Links the account to an existing member that has no account yet.
     */
    #[\NoDiscard]
    public function linkMember(string $memberId, string $accountId): ?LinkMemberFailure;
}
