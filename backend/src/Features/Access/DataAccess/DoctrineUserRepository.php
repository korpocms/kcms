<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Doctrine\ORM\EntityManagerInterface;
use Kcms\Features\Access\DataAccess\Entities\UserEntity;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\AddUserFailure;
use Kcms\Features\Access\Domain\Ports\AdministratorsFailure;
use Kcms\Features\Access\Domain\Ports\AllUsersFailure;
use Kcms\Features\Access\Domain\Ports\ChangeAdminAtFailure;
use Kcms\Features\Access\Domain\Ports\ChangeBlockedAtFailure;
use Kcms\Features\Access\Domain\Ports\ChangePasswordHashFailure;
use Kcms\Features\Access\Domain\Ports\CountUsersFailure;
use Kcms\Features\Access\Domain\Ports\FindUserByEmailFailure;
use Kcms\Features\Access\Domain\Ports\FindUserByIdFailure;
use Kcms\Features\Access\Domain\Ports\FindUsersByIdsFailure;
use Kcms\Features\Access\Domain\Ports\UserRepository;
use Kcms\Features\Access\Domain\Ports\UsersByIdsFailure;

final readonly class DoctrineUserRepository implements UserRepository
{
    public function __construct(private DoctrineWork $doctrine) {}

    #[\NoDiscard]
    public function findById(string $id): FindUserByIdFailure|User
    {
        $entity = $this->doctrine->run('Reading a user', static fn (EntityManagerInterface $entityManager): ?UserEntity => $entityManager->find(UserEntity::class, $id));

        return match (true) {
            $entity instanceof RunDoctrineWorkFailure => FindUserByIdFailure::DatabaseFailed,
            null === $entity => FindUserByIdFailure::NotFound,
            default => self::toModel($entity),
        };
    }

    #[\NoDiscard]
    public function findByIds(array $ids): array|FindUsersByIdsFailure
    {
        if ([] === $ids) {
            return [];
        }
        $entities = $this->doctrine->run('Reading users', static fn (EntityManagerInterface $entityManager): array => $entityManager->getRepository(UserEntity::class)->findBy(['id' => $ids]));

        return $entities instanceof RunDoctrineWorkFailure ? FindUsersByIdsFailure::DatabaseFailed : array_map(self::toModel(...), $entities);
    }

    #[\NoDiscard]
    public function findByEmail(string $email): FindUserByEmailFailure|User
    {
        $entity = $this->doctrine->run('Reading a user', static fn (EntityManagerInterface $entityManager): ?UserEntity => $entityManager->getRepository(UserEntity::class)->findOneBy(['email' => $email]));

        return match (true) {
            $entity instanceof RunDoctrineWorkFailure => FindUserByEmailFailure::DatabaseFailed,
            null === $entity => FindUserByEmailFailure::NotFound,
            default => self::toModel($entity),
        };
    }

    #[\NoDiscard]
    public function count(): CountUsersFailure|int
    {
        $count = $this->doctrine->run('Counting the users', static fn (EntityManagerInterface $entityManager): int => $entityManager->getRepository(UserEntity::class)->count());

        return $count instanceof RunDoctrineWorkFailure ? CountUsersFailure::DatabaseFailed : $count;
    }

    #[\NoDiscard]
    public function add(User $user): ?AddUserFailure
    {
        $added = $this->doctrine->run('Adding a user', static function (EntityManagerInterface $entityManager) use ($user): null {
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

            return null;
        });

        return $added instanceof RunDoctrineWorkFailure ? AddUserFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function all(): AllUsersFailure|array
    {
        $entities = $this->doctrine->run('Reading the users', static fn (EntityManagerInterface $entityManager): array => $entityManager->getRepository(UserEntity::class)->findBy([], ['displayName' => 'ASC', 'email' => 'ASC']));

        return $entities instanceof RunDoctrineWorkFailure ? AllUsersFailure::DatabaseFailed : array_map(self::toModel(...), $entities);
    }

    #[\NoDiscard]
    public function byIds(array $ids): array|UsersByIdsFailure
    {
        $entities = $this->doctrine->run('Reading users by ID', static fn (EntityManagerInterface $entityManager): array => $entityManager->getRepository(UserEntity::class)->findBy(['id' => $ids]));

        return $entities instanceof RunDoctrineWorkFailure ? UsersByIdsFailure::DatabaseFailed : array_map(self::toModel(...), $entities);
    }

    #[\NoDiscard]
    public function administrators(): AdministratorsFailure|array
    {
        $users = $this->all();

        return $users instanceof AllUsersFailure
            ? AdministratorsFailure::DatabaseFailed
            : array_values(array_filter($users, static fn (User $user): bool => null !== $user->adminAt));
    }

    #[\NoDiscard]
    public function changeAdminAt(string $userId, ?\DateTimeImmutable $adminAt): ?ChangeAdminAtFailure
    {
        $changed = $this->doctrine->run('Changing the administrator flag', static function (EntityManagerInterface $entityManager) use ($userId, $adminAt): null {
            $entity = $entityManager->find(UserEntity::class, $userId);
            if (null !== $entity) {
                $entity->adminAt = self::stored($adminAt);
                $entityManager->flush();
            }

            return null;
        });

        return $changed instanceof RunDoctrineWorkFailure ? ChangeAdminAtFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function changeBlockedAt(string $userId, ?\DateTimeImmutable $blockedAt): ?ChangeBlockedAtFailure
    {
        $changed = $this->doctrine->run('Changing the block', static function (EntityManagerInterface $entityManager) use ($userId, $blockedAt): null {
            $entity = $entityManager->find(UserEntity::class, $userId);
            if (null !== $entity) {
                $entity->blockedAt = self::stored($blockedAt);
                $entityManager->flush();
            }

            return null;
        });

        return $changed instanceof RunDoctrineWorkFailure ? ChangeBlockedAtFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function changePasswordHash(string $userId, string $passwordHash): ?ChangePasswordHashFailure
    {
        $changed = $this->doctrine->run('Changing the password hash', static function (EntityManagerInterface $entityManager) use ($userId, $passwordHash): null {
            $entity = $entityManager->find(UserEntity::class, $userId);
            if (null !== $entity) {
                $entity->passwordHash = $passwordHash;
                $entityManager->flush();
            }

            return null;
        });

        return $changed instanceof RunDoctrineWorkFailure ? ChangePasswordHashFailure::DatabaseFailed : null;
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
