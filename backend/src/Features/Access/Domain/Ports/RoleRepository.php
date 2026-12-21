<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Features\Access\Domain\Model\BuiltinRole;
use Kcms\Features\Access\Domain\Model\Role;

interface RoleRepository
{
    public function builtin(BuiltinRole $role): ?Role;

    /**
     * @return list<Role>
     */
    public function ofUser(string $userId): array;
}
