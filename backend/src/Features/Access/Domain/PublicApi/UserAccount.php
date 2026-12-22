<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * An account as the user administration shows it.
 */
final readonly class UserAccount
{
    /**
     * @param list<UserGroup> $groups                 ordered by display name
     * @param list<string>    $permissionNames        every permission the account holds, ordered by name
     * @param bool            $canChangeAdministrator whether the caller may grant or revoke its administration: never their own
     */
    public function __construct(
        public string $id,
        public string $email,
        public string $displayName,
        public bool $administrator,
        public bool $blocked,
        public bool $hasPassword,
        public array $groups,
        public array $permissionNames,
        public bool $canChangeAdministrator,
    ) {}
}
