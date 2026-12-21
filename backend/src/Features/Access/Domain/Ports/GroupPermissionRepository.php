<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

interface GroupPermissionRepository
{
    /**
     * @param list<string> $groupReferences
     *
     * @return GroupPermissionsOfFailure|list<string> the permission names stored for any of the groups, without duplicates
     */
    #[\NoDiscard]
    public function permissionsOf(array $groupReferences): array|GroupPermissionsOfFailure;

    /**
     * @param list<string> $permissionNames
     */
    #[\NoDiscard]
    public function replace(string $groupReference, array $permissionNames): ?ReplaceGroupPermissionsFailure;
}
