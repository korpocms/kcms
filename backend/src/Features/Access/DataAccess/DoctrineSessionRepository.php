<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Access\DataAccess\Entities\SessionEntity;
use Kcms\Features\Access\DataAccess\Entities\UserEntity;
use Kcms\Features\Access\Domain\Model\Session;
use Kcms\Features\Access\Domain\Ports\SessionRepository;

final readonly class DoctrineSessionRepository implements SessionRepository
{
    public function __construct(private Persistence $persistence) {}

    public function add(Session $session): void
    {
        $entityManager = EntityManagers::of($this->persistence);
        $entityManager->persist(new SessionEntity(
            $session->tokenHash,
            $entityManager->getReference(UserEntity::class, $session->userId) ?? throw new \LogicException('No user reference.'),
            UtcTime::toStored($session->createdAt),
            UtcTime::toStored($session->lastSeenAt),
            UtcTime::toStored($session->expiresAt),
        ));
        $entityManager->flush();
    }

    public function unexpired(string $tokenHash, \DateTimeImmutable $now): ?Session
    {
        $entity = EntityManagers::of($this->persistence)->createQueryBuilder()
            ->select('s')
            ->from(SessionEntity::class, 's')
            ->where('s.tokenHash = :hash')
            ->andWhere('s.expiresAt > :now')
            ->setParameter('hash', $tokenHash)
            ->setParameter('now', UtcTime::toStored($now), 'datetime_immutable')
            ->getQuery()
            ->getOneOrNullResult()
        ;

        return $entity instanceof SessionEntity ? new Session(
            $entity->tokenHash,
            $entity->user->id,
            UtcTime::fromStored($entity->createdAt),
            UtcTime::fromStored($entity->lastSeenAt),
            UtcTime::fromStored($entity->expiresAt),
        ) : null;
    }

    public function touch(string $tokenHash, \DateTimeImmutable $lastSeenAt, \DateTimeImmutable $expiresAt): void
    {
        EntityManagers::of($this->persistence)->createQueryBuilder()
            ->update(SessionEntity::class, 's')
            ->set('s.lastSeenAt', ':lastSeenAt')
            ->set('s.expiresAt', ':expiresAt')
            ->where('s.tokenHash = :hash')
            ->setParameter('lastSeenAt', UtcTime::toStored($lastSeenAt), 'datetime_immutable')
            ->setParameter('expiresAt', UtcTime::toStored($expiresAt), 'datetime_immutable')
            ->setParameter('hash', $tokenHash)
            ->getQuery()
            ->execute()
        ;
    }

    public function delete(string $tokenHash): void
    {
        EntityManagers::of($this->persistence)->createQueryBuilder()
            ->delete(SessionEntity::class, 's')
            ->where('s.tokenHash = :hash')
            ->setParameter('hash', $tokenHash)
            ->getQuery()
            ->execute()
        ;
    }
}
