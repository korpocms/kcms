<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Doctrine\ORM\EntityManagerInterface;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Access\DataAccess\Entities\SessionEntity;
use Kcms\Features\Access\DataAccess\Entities\UserEntity;
use Kcms\Features\Access\Domain\Model\Session;
use Kcms\Features\Access\Domain\Ports\AddSessionFailure;
use Kcms\Features\Access\Domain\Ports\DeleteSessionFailure;
use Kcms\Features\Access\Domain\Ports\DeleteUserSessionsFailure;
use Kcms\Features\Access\Domain\Ports\FindSessionFailure;
use Kcms\Features\Access\Domain\Ports\SessionRepository;
use Kcms\Features\Access\Domain\Ports\TouchSessionFailure;

final readonly class DoctrineSessionRepository implements SessionRepository
{
    public function __construct(private DoctrineWork $doctrine) {}

    #[\NoDiscard]
    public function add(Session $session): ?AddSessionFailure
    {
        $added = $this->doctrine->run('Adding a session', static function (EntityManagerInterface $entityManager) use ($session): null {
            $entityManager->persist(new SessionEntity(
                $session->tokenHash,
                $entityManager->getReference(UserEntity::class, $session->userId) ?? throw new Unrecoverable('UserEntity is a mapped entity, so Doctrine returns a reference to it'),
                UtcTime::toStored($session->createdAt),
                UtcTime::toStored($session->lastSeenAt),
                UtcTime::toStored($session->expiresAt),
            ));
            $entityManager->flush();

            return null;
        });

        return $added instanceof RunDoctrineWorkFailure ? AddSessionFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function findUnexpired(string $tokenHash, \DateTimeImmutable $now): FindSessionFailure|Session
    {
        $entity = $this->doctrine->run('Reading a session', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->select('s')
            ->from(SessionEntity::class, 's')
            ->where('s.tokenHash = :hash')
            ->andWhere('s.expiresAt > :now')
            ->setParameter('hash', $tokenHash)
            ->setParameter('now', UtcTime::toStored($now), 'datetime_immutable')
            ->getQuery()
            ->getOneOrNullResult());

        return match (true) {
            $entity instanceof RunDoctrineWorkFailure => FindSessionFailure::DatabaseFailed,
            $entity instanceof SessionEntity => new Session(
                $entity->tokenHash,
                $entity->user->id,
                UtcTime::fromStored($entity->createdAt),
                UtcTime::fromStored($entity->lastSeenAt),
                UtcTime::fromStored($entity->expiresAt),
            ),
            default => FindSessionFailure::NotFound,
        };
    }

    #[\NoDiscard]
    public function touch(string $tokenHash, \DateTimeImmutable $lastSeenAt, \DateTimeImmutable $expiresAt): ?TouchSessionFailure
    {
        $touched = $this->doctrine->run('Touching a session', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->update(SessionEntity::class, 's')
            ->set('s.lastSeenAt', ':lastSeenAt')
            ->set('s.expiresAt', ':expiresAt')
            ->where('s.tokenHash = :hash')
            ->setParameter('lastSeenAt', UtcTime::toStored($lastSeenAt), 'datetime_immutable')
            ->setParameter('expiresAt', UtcTime::toStored($expiresAt), 'datetime_immutable')
            ->setParameter('hash', $tokenHash)
            ->getQuery()
            ->execute());

        return $touched instanceof RunDoctrineWorkFailure ? TouchSessionFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function delete(string $tokenHash): ?DeleteSessionFailure
    {
        $deleted = $this->doctrine->run('Deleting a session', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->delete(SessionEntity::class, 's')
            ->where('s.tokenHash = :hash')
            ->setParameter('hash', $tokenHash)
            ->getQuery()
            ->execute());

        return $deleted instanceof RunDoctrineWorkFailure ? DeleteSessionFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function deleteForUser(string $userId): ?DeleteUserSessionsFailure
    {
        $deleted = $this->doctrine->run('Deleting the sessions of a user', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->delete(SessionEntity::class, 's')
            ->where('s.user = :user')
            ->setParameter('user', $userId)
            ->getQuery()
            ->execute());

        return $deleted instanceof RunDoctrineWorkFailure ? DeleteUserSessionsFailure::DatabaseFailed : null;
    }
}
