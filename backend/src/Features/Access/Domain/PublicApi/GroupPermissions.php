<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * The permissions a group grants its members, with the catalog of
 * permissions it can be granted.
 */
final readonly class GroupPermissions
{
    /**
     * @param list<string>              $permissionNames ordered by name, without names that are no longer grantable
     * @param list<GrantablePermission> $catalog         in the order of the registered permissions
     */
    public function __construct(
        public string $groupReference,
        public array $permissionNames,
        public array $catalog,
    ) {}
}
