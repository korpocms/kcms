<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Access\DataAccess\Entities\LoginAttemptEntity;
use Kcms\Features\Access\Domain\Model\FailedLogins;
use Kcms\Features\Access\Domain\Model\LoginAttemptKind;
use Kcms\Features\Access\Domain\Ports\LoginAttemptRepository;

final readonly class DoctrineLoginAttemptRepository implements LoginAttemptRepository
{
    public function __construct(private Persistence $persistence) {}

    public function unexpiredFailures(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $now): FailedLogins
    {
        $query = EntityManagers::of($this->persistence)->createQueryBuilder()
            ->from(LoginAttemptEntity::class, 'a')
            ->where('a.kind = :kind')
            ->andWhere('a.subjectHash = :subject')
            ->andWhere('a.expiresAt > :now')
            ->setParameter('kind', $kind->value)
            ->setParameter('subject', $subjectHash)
            ->setParameter('now', UtcTime::toStored($now), 'datetime_immutable')
        ;
        $count = (int) (clone $query)->select('COUNT(a.id)')->getQuery()->getSingleScalarResult();
        $latest = 0 === $count ? null : $query->select('a')->orderBy('a.failedAt', 'DESC')->setMaxResults(1)->getQuery()->getOneOrNullResult();

        return new FailedLogins($count, $latest instanceof LoginAttemptEntity ? UtcTime::fromStored($latest->failedAt) : null);
    }

    public function addFailure(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $failedAt, \DateTimeImmutable $expiresAt): void
    {
        $entityManager = EntityManagers::of($this->persistence);
        $entityManager->persist(new LoginAttemptEntity($kind->value, $subjectHash, UtcTime::toStored($failedAt), UtcTime::toStored($expiresAt)));
        $entityManager->flush();
    }

    public function clear(LoginAttemptKind $kind, string $subjectHash): void
    {
        EntityManagers::of($this->persistence)->createQueryBuilder()
            ->delete(LoginAttemptEntity::class, 'a')
            ->where('a.kind = :kind')
            ->andWhere('a.subjectHash = :subject')
            ->setParameter('kind', $kind->value)
            ->setParameter('subject', $subjectHash)
            ->getQuery()
            ->execute()
        ;
    }
}
