<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Access\DataAccess\Entities\UserEntity;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\UserRepository;

final readonly class DoctrineUserRepository implements UserRepository
{
    public function __construct(private Persistence $persistence) {}

    public function byId(string $id): ?User
    {
        $entity = EntityManagers::of($this->persistence)->find(UserEntity::class, $id);

        return null === $entity ? null : self::toModel($entity);
    }

    public function byEmail(string $email): ?User
    {
        $entity = EntityManagers::of($this->persistence)->getRepository(UserEntity::class)->findOneBy(['email' => $email]);

        return null === $entity ? null : self::toModel($entity);
    }

    public function count(): int
    {
        return EntityManagers::of($this->persistence)->getRepository(UserEntity::class)->count();
    }

    public function add(User $user): void
    {
        $entityManager = EntityManagers::of($this->persistence);
        $entityManager->persist(new UserEntity(
            $user->id,
            $user->email,
            $user->displayName,
            $user->passwordHash,
            self::stored($user->blockedAt),
            self::stored($user->adminAt),
            UtcTime::toStored($user->createdAt),
        ));
        $entityManager->flush();
    }

    public function all(): array
    {
        return array_map(self::toModel(...), EntityManagers::of($this->persistence)->getRepository(UserEntity::class)->findBy([], ['displayName' => 'ASC', 'email' => 'ASC']));
    }

    public function administrators(): array
    {
        return array_values(array_filter($this->all(), static fn (User $user): bool => null !== $user->adminAt));
    }

    public function changeAdminAt(string $userId, ?\DateTimeImmutable $adminAt): void
    {
        $entityManager = EntityManagers::of($this->persistence);
        $entity = $entityManager->find(UserEntity::class, $userId);
        if (null !== $entity) {
            $entity->adminAt = self::stored($adminAt);
            $entityManager->flush();
        }
    }

    public function changeBlockedAt(string $userId, ?\DateTimeImmutable $blockedAt): void
    {
        $entityManager = EntityManagers::of($this->persistence);
        $entity = $entityManager->find(UserEntity::class, $userId);
        if (null !== $entity) {
            $entity->blockedAt = self::stored($blockedAt);
            $entityManager->flush();
        }
    }

    public function changePasswordHash(string $userId, string $passwordHash): void
    {
        $entityManager = EntityManagers::of($this->persistence);
        $entity = $entityManager->find(UserEntity::class, $userId);
        if (null !== $entity) {
            $entity->passwordHash = $passwordHash;
            $entityManager->flush();
        }
    }

    private static function toModel(UserEntity $entity): User
    {
        return new User($entity->id, $entity->email, $entity->displayName, $entity->passwordHash, self::read($entity->blockedAt), self::read($entity->adminAt), UtcTime::fromStored($entity->createdAt));
    }

    private static function stored(?\DateTimeImmutable $time): ?\DateTimeImmutable
    {
        return null === $time ? null : UtcTime::toStored($time);
    }

    private static function read(?\DateTimeImmutable $time): ?\DateTimeImmutable
    {
        return null === $time ? null : UtcTime::fromStored($time);
    }
}
