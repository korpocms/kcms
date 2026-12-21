<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Access\DataAccess\Entities\RoleEntity;
use Kcms\Features\Access\DataAccess\Entities\RolePermissionEntity;
use Kcms\Features\Access\DataAccess\Entities\UserEntity;
use Kcms\Features\Access\Domain\Model\BuiltinRole;
use Kcms\Features\Access\Domain\Model\Role;
use Kcms\Features\Access\Domain\Ports\RoleRepository;

final readonly class DoctrineRoleRepository implements RoleRepository
{
    public function __construct(private Persistence $persistence) {}

    public function builtin(BuiltinRole $role): ?Role
    {
        $entity = EntityManagers::of($this->persistence)->createQueryBuilder()
            ->select('r', 'p')
            ->from(RoleEntity::class, 'r')
            ->leftJoin('r.permissions', 'p')
            ->where('r.builtin = :builtin')
            ->setParameter('builtin', $role->value)
            ->getQuery()
            ->getOneOrNullResult()
        ;

        return $entity instanceof RoleEntity ? self::toModel($entity) : null;
    }

    public function ofUser(string $userId): array
    {
        $user = EntityManagers::of($this->persistence)->createQueryBuilder()
            ->select('u', 'r', 'p')
            ->from(UserEntity::class, 'u')
            ->leftJoin('u.roles', 'r')
            ->leftJoin('r.permissions', 'p')
            ->where('u.id = :user')
            ->setParameter('user', $userId)
            ->getQuery()
            ->getOneOrNullResult()
        ;

        return $user instanceof UserEntity ? array_values(array_map(self::toModel(...), $user->roles->toArray())) : [];
    }

    private static function toModel(RoleEntity $entity): Role
    {
        return new Role(
            $entity->id,
            $entity->name,
            null === $entity->builtin ? null : BuiltinRole::tryFrom($entity->builtin),
            array_values(array_map(static fn (RolePermissionEntity $permission): string => $permission->permission, $entity->permissions->toArray())),
        );
    }
}
