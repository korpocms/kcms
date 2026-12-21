<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Doctrine\ORM\EntityManagerInterface;
use Kcms\Features\Access\DataAccess\Entities\LoginAttemptEntity;
use Kcms\Features\Access\Domain\Model\FailedLogins;
use Kcms\Features\Access\Domain\Model\LoginAttemptKind;
use Kcms\Features\Access\Domain\Ports\AddFailedLoginFailure;
use Kcms\Features\Access\Domain\Ports\ClearFailedLoginsFailure;
use Kcms\Features\Access\Domain\Ports\FailedLoginsFailure;
use Kcms\Features\Access\Domain\Ports\LoginAttemptRepository;

final readonly class DoctrineLoginAttemptRepository implements LoginAttemptRepository
{
    public function __construct(private DoctrineWork $doctrine) {}

    #[\NoDiscard]
    public function failedLogins(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $now): FailedLogins|FailedLoginsFailure
    {
        $failures = $this->doctrine->run('Reading the failed logins', static function (EntityManagerInterface $entityManager) use ($kind, $subjectHash, $now): FailedLogins {
            $query = $entityManager->createQueryBuilder()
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
        });

        return $failures instanceof RunDoctrineWorkFailure ? FailedLoginsFailure::DatabaseFailed : $failures;
    }

    #[\NoDiscard]
    public function addFailedLogin(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $failedAt, \DateTimeImmutable $expiresAt): ?AddFailedLoginFailure
    {
        $added = $this->doctrine->run('Adding a failed login', static function (EntityManagerInterface $entityManager) use ($kind, $subjectHash, $failedAt, $expiresAt): null {
            $entityManager->persist(new LoginAttemptEntity($kind->value, $subjectHash, UtcTime::toStored($failedAt), UtcTime::toStored($expiresAt)));
            $entityManager->flush();

            return null;
        });

        return $added instanceof RunDoctrineWorkFailure ? AddFailedLoginFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function clearFailedLogins(LoginAttemptKind $kind, string $subjectHash): ?ClearFailedLoginsFailure
    {
        $cleared = $this->doctrine->run('Clearing the failed logins', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->delete(LoginAttemptEntity::class, 'a')
            ->where('a.kind = :kind')
            ->andWhere('a.subjectHash = :subject')
            ->setParameter('kind', $kind->value)
            ->setParameter('subject', $subjectHash)
            ->getQuery()
            ->execute());

        return $cleared instanceof RunDoctrineWorkFailure ? ClearFailedLoginsFailure::DatabaseFailed : null;
    }
}
