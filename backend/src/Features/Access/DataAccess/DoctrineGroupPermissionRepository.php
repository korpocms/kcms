<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Access\DataAccess\Entities\GroupPermissionEntity;
use Kcms\Features\Access\Domain\Ports\GroupPermissionRepository;

final readonly class DoctrineGroupPermissionRepository implements GroupPermissionRepository
{
    public function __construct(private Persistence $persistence) {}

    public function permissionsOf(array $groupReferences): array
    {
        if ([] === $groupReferences) {
            return [];
        }
        $entities = EntityManagers::of($this->persistence)->getRepository(GroupPermissionEntity::class)->findBy(['groupReference' => $groupReferences]);

        return array_values(array_unique(array_map(static fn (GroupPermissionEntity $entity): string => $entity->permission, $entities)));
    }

    public function replace(string $groupReference, array $permissionNames): void
    {
        $entityManager = EntityManagers::of($this->persistence);
        foreach ($entityManager->getRepository(GroupPermissionEntity::class)->findBy(['groupReference' => $groupReference]) as $entity) {
            $entityManager->remove($entity);
        }
        // Removals are flushed first, so a name kept in the new set is inserted anew without a key conflict.
        $entityManager->flush();
        foreach ($permissionNames as $name) {
            $entityManager->persist(new GroupPermissionEntity($groupReference, $name));
        }
        $entityManager->flush();
    }
}
