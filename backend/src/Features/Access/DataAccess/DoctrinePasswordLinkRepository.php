<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Doctrine\ORM\EntityManagerInterface;
use Kcms\Features\Access\DataAccess\Entities\PasswordLinkEntity;
use Kcms\Features\Access\Domain\Model\PasswordLink;
use Kcms\Features\Access\Domain\Model\PasswordLinkKind;
use Kcms\Features\Access\Domain\Ports\DeletePasswordLinkFailure;
use Kcms\Features\Access\Domain\Ports\FindPasswordLinkFailure;
use Kcms\Features\Access\Domain\Ports\PasswordLinkRepository;
use Kcms\Features\Access\Domain\Ports\ReplacePasswordLinkFailure;

final readonly class DoctrinePasswordLinkRepository implements PasswordLinkRepository
{
    public function __construct(private DoctrineWork $doctrine) {}

    #[\NoDiscard]
    public function replace(PasswordLink $link): ?ReplacePasswordLinkFailure
    {
        $replaced = $this->doctrine->run('Replacing a password link', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->wrapInTransaction(static function (EntityManagerInterface $entityManager) use ($link): null {
            $entityManager->createQueryBuilder()
                ->delete(PasswordLinkEntity::class, 'l')
                ->where('l.userId = :user')
                ->setParameter('user', $link->userId)
                ->getQuery()
                ->execute()
            ;
            $entityManager->persist(new PasswordLinkEntity(
                $link->userId,
                $link->tokenHash,
                $link->kind->value,
                $link->issuedBy,
                UtcTime::toStored($link->createdAt),
                UtcTime::toStored($link->expiresAt),
            ));
            $entityManager->flush();

            return null;
        }));

        return $replaced instanceof RunDoctrineWorkFailure ? ReplacePasswordLinkFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function findUnexpired(string $tokenHash, \DateTimeImmutable $now): FindPasswordLinkFailure|PasswordLink
    {
        $entity = $this->doctrine->run('Reading a password link', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->select('l')
            ->from(PasswordLinkEntity::class, 'l')
            ->where('l.tokenHash = :hash')
            ->andWhere('l.expiresAt > :now')
            ->setParameter('hash', $tokenHash)
            ->setParameter('now', UtcTime::toStored($now), 'datetime_immutable')
            ->getQuery()
            ->getOneOrNullResult());
        if ($entity instanceof RunDoctrineWorkFailure) {
            return FindPasswordLinkFailure::DatabaseFailed;
        }
        if (!$entity instanceof PasswordLinkEntity) {
            return FindPasswordLinkFailure::NotFound;
        }
        // Stored data can be wrong: tryFrom(), never from().
        $kind = PasswordLinkKind::tryFrom($entity->kind);
        if (null === $kind) {
            return FindPasswordLinkFailure::CorruptRecord;
        }

        return new PasswordLink(
            $entity->userId,
            $entity->tokenHash,
            $kind,
            $entity->issuedBy,
            UtcTime::fromStored($entity->createdAt),
            UtcTime::fromStored($entity->expiresAt),
        );
    }

    #[\NoDiscard]
    public function delete(string $userId): ?DeletePasswordLinkFailure
    {
        $deleted = $this->doctrine->run('Deleting a password link', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->delete(PasswordLinkEntity::class, 'l')
            ->where('l.userId = :user')
            ->setParameter('user', $userId)
            ->getQuery()
            ->execute());

        return $deleted instanceof RunDoctrineWorkFailure ? DeletePasswordLinkFailure::DatabaseFailed : null;
    }
}
