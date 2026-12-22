<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Doctrine\ORM\EntityManagerInterface;
use Kcms\Features\Access\DataAccess\Entities\GroupPermissionEntity;
use Kcms\Features\Access\Domain\Ports\GroupPermissionRepository;
use Kcms\Features\Access\Domain\Ports\GroupPermissionsOfFailure;
use Kcms\Features\Access\Domain\Ports\ReplaceGroupPermissionsFailure;

final readonly class DoctrineGroupPermissionRepository implements GroupPermissionRepository
{
    public function __construct(private DoctrineWork $doctrine) {}

    #[\NoDiscard]
    public function permissionsOf(array $groupReferences): array|GroupPermissionsOfFailure
    {
        if ([] === $groupReferences) {
            return [];
        }
        $entities = $this->doctrine->run('Reading the group permissions', static fn (EntityManagerInterface $entityManager): array => $entityManager->getRepository(GroupPermissionEntity::class)->findBy(['groupReference' => $groupReferences]));
        if ($entities instanceof RunDoctrineWorkFailure) {
            return GroupPermissionsOfFailure::DatabaseFailed;
        }

        return array_values(array_unique(array_map(static fn (GroupPermissionEntity $entity): string => $entity->permission, $entities)));
    }

    #[\NoDiscard]
    public function replace(string $groupReference, array $permissionNames): ?ReplaceGroupPermissionsFailure
    {
        $replaced = $this->doctrine->run('Replacing the group permissions', static function (EntityManagerInterface $entityManager) use ($groupReference, $permissionNames): null {
            foreach ($entityManager->getRepository(GroupPermissionEntity::class)->findBy(['groupReference' => $groupReference]) as $entity) {
                $entityManager->remove($entity);
            }
            // Removals are flushed first, so a name kept in the new set is inserted anew without a key conflict.
            $entityManager->flush();
            foreach ($permissionNames as $name) {
                $entityManager->persist(new GroupPermissionEntity($groupReference, $name));
            }
            $entityManager->flush();

            return null;
        });

        return $replaced instanceof RunDoctrineWorkFailure ? ReplaceGroupPermissionsFailure::DatabaseFailed : null;
    }
}
