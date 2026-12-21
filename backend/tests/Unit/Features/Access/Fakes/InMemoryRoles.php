<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\BuiltinRole;
use Kcms\Features\Access\Domain\Model\Role;
use Kcms\Features\Access\Domain\Ports\RoleRepository;

final class InMemoryRoles implements RoleRepository
{
    /**
     * @param list<Role>                  $roles
     * @param array<string, list<string>> $userRoleIds
     */
    public function __construct(
        public array $roles = [],
        public array $userRoleIds = [],
    ) {}

    public function builtin(BuiltinRole $role): ?Role
    {
        foreach ($this->roles as $candidate) {
            if ($candidate->builtin === $role) {
                return $candidate;
            }
        }

        return null;
    }

    public function ofUser(string $userId): array
    {
        $ids = $this->userRoleIds[$userId] ?? [];

        return array_values(array_filter($this->roles, static fn (Role $role): bool => in_array($role->id, $ids, true)));
    }
}
