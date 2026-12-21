<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

interface GroupPermissionRepository
{
    /**
     * @param list<string> $groupReferences
     *
     * @return list<string> the permission names stored for any of the groups, without duplicates
     */
    public function permissionsOf(array $groupReferences): array;

    /**
     * @param list<string> $permissionNames
     */
    public function replace(string $groupReference, array $permissionNames): void;
}
