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
     * @return list<MemberChoice> the members without an account, which a new account can be linked to
     */
    public function members(): array;

    /**
     * Creates a member and links the account to it.
     *
     * @throws CreationRejected if the member is refused
     */
    public function createMember(string $firstName, string $lastName, string $accountId): void;

    /**
     * Links the account to an existing member that has no account yet.
     *
     * @throws CreationRejected if the member does not exist or has an account
     */
    public function linkMember(string $memberId, string $accountId): void;
}
