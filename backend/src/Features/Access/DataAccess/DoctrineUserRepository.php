<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Access\DataAccess\Entities\RoleEntity;
use Kcms\Features\Access\DataAccess\Entities\UserEntity;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\UserRepository;

final readonly class DoctrineUserRepository implements UserRepository
{
    public function __construct(private Persistence $persistence) {}

    public function byId(string $id): ?User
    {
        $entity = $this->persistence->entityManager()->find(UserEntity::class, $id);

        return null === $entity ? null : self::toModel($entity);
    }

    public function byEmail(string $email): ?User
    {
        $entity = $this->persistence->entityManager()->getRepository(UserEntity::class)->findOneBy(['email' => $email]);

        return null === $entity ? null : self::toModel($entity);
    }

    public function count(): int
    {
        return $this->persistence->entityManager()->getRepository(UserEntity::class)->count();
    }

    public function add(User $user, array $roleIds): void
    {
        $entityManager = $this->persistence->entityManager();
        $entity = new UserEntity($user->id, $user->email, $user->displayName, $user->passwordHash, $user->blocked, UtcTime::toStored($user->createdAt));
        foreach ($roleIds as $roleId) {
            $entity->roles->add($entityManager->getReference(RoleEntity::class, $roleId) ?? throw new \LogicException('No role reference.'));
        }
        $entityManager->persist($entity);
        $entityManager->flush();
    }

    public function changePasswordHash(string $userId, string $passwordHash): void
    {
        $entityManager = $this->persistence->entityManager();
        $entity = $entityManager->find(UserEntity::class, $userId);
        if (null !== $entity) {
            $entity->passwordHash = $passwordHash;
            $entityManager->flush();
        }
    }

    private static function toModel(UserEntity $entity): User
    {
        return new User($entity->id, $entity->email, $entity->displayName, $entity->passwordHash, $entity->blocked, UtcTime::fromStored($entity->createdAt));
    }
}
