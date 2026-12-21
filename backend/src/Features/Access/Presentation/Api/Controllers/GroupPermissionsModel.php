<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Features\Access\Domain\PublicApi\GrantablePermission;
use Kcms\Features\Access\Domain\PublicApi\GroupPermissions;
use Kcms\Features\Access\Presentation\Api\Models\GrantablePermission as GrantablePermissionModel;
use Kcms\Features\Access\Presentation\Api\Models\GroupPermissions as GroupPermissionsData;

/**
 * Maps a group's permissions to the API.
 */
final class GroupPermissionsModel
{
    private function __construct() {}

    public static function of(GroupPermissions $permissions): GroupPermissionsData
    {
        return new GroupPermissionsData(
            $permissions->groupReference,
            $permissions->permissionNames,
            array_map(
                static fn (GrantablePermission $permission): GrantablePermissionModel => new GrantablePermissionModel($permission->name, $permission->label, $permission->description, $permission->source, $permission->implies),
                $permissions->catalog,
            ),
        );
    }
}
