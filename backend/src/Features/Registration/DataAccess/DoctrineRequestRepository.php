<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\DataAccess;

use Doctrine\Common\Collections\Criteria;
use Doctrine\Common\Collections\Order;
use Doctrine\ORM\EntityManagerInterface;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Registration\DataAccess\Entities\RequestEntity;
use Kcms\Features\Registration\Domain\Model\RegistrationRequest;
use Kcms\Features\Registration\Domain\Ports\AddRequestFailure;
use Kcms\Features\Registration\Domain\Ports\ArchivedRequestsFailure;
use Kcms\Features\Registration\Domain\Ports\FindArchivedRequestFailure;
use Kcms\Features\Registration\Domain\Ports\FindPendingRequestFailure;
use Kcms\Features\Registration\Domain\Ports\MarkAcceptedFailure;
use Kcms\Features\Registration\Domain\Ports\MarkArchivedFailure;
use Kcms\Features\Registration\Domain\Ports\MarkRestoredFailure;
use Kcms\Features\Registration\Domain\Ports\PendingRequestsFailure;
use Kcms\Features\Registration\Domain\Ports\RequestRepository;

/**
 * Times are stored as UTC wall-clock values and read back as UTC,
 * whatever time zone the host configures.
 */
final readonly class DoctrineRequestRepository implements RequestRepository
{
    private const array PENDING = ['acceptedAt' => null, 'archivedAt' => null];

    public function __construct(private DoctrineWork $doctrine) {}

    #[\NoDiscard]
    public function add(RegistrationRequest $request): ?AddRequestFailure
    {
        $added = $this->doctrine->run('Adding a request', static function (EntityManagerInterface $entityManager) use ($request): null {
            $entityManager->persist(new RequestEntity(
                $request->id,
                $request->email,
                $request->firstName,
                $request->lastName,
                $request->birthday,
                self::stored($request->createdAt),
            ));
            $entityManager->flush();

            return null;
        });

        return $added instanceof RunDoctrineWorkFailure ? AddRequestFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function pendingById(string $id): FindPendingRequestFailure|RegistrationRequest
    {
        $entity = $this->doctrine->run('Reading a request', static fn (EntityManagerInterface $entityManager): ?RequestEntity => $entityManager->getRepository(RequestEntity::class)->findOneBy(['id' => $id] + self::PENDING));

        return match (true) {
            $entity instanceof RunDoctrineWorkFailure => FindPendingRequestFailure::DatabaseFailed,
            null === $entity => FindPendingRequestFailure::NotFound,
            default => self::toModel($entity),
        };
    }

    #[\NoDiscard]
    public function pending(): array|PendingRequestsFailure
    {
        $entities = $this->doctrine->run('Reading the requests', static fn (EntityManagerInterface $entityManager): array => $entityManager->getRepository(RequestEntity::class)->findBy(self::PENDING, ['createdAt' => 'ASC']));

        return $entities instanceof RunDoctrineWorkFailure ? PendingRequestsFailure::DatabaseFailed : array_map(self::toModel(...), $entities);
    }

    #[\NoDiscard]
    public function archived(): ArchivedRequestsFailure|array
    {
        $archived = Criteria::create()->where(Criteria::expr()->neq('archivedAt', null))->orderBy(['archivedAt' => Order::Descending]);
        $entities = $this->doctrine->run('Reading the archived requests', static fn (EntityManagerInterface $entityManager): array => $entityManager->getRepository(RequestEntity::class)->matching($archived)->toArray());

        return $entities instanceof RunDoctrineWorkFailure ? ArchivedRequestsFailure::DatabaseFailed : array_values(array_map(self::toModel(...), $entities));
    }

    #[\NoDiscard]
    public function markAccepted(string $id, \DateTimeImmutable $acceptedAt): ?MarkAcceptedFailure
    {
        return $this->change('Accepting a request', $id, static function (RequestEntity $entity) use ($acceptedAt): void { $entity->acceptedAt = self::stored($acceptedAt); })
            ? null
            : MarkAcceptedFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function markArchived(string $id, \DateTimeImmutable $archivedAt): ?MarkArchivedFailure
    {
        return $this->change('Archiving a request', $id, static function (RequestEntity $entity) use ($archivedAt): void { $entity->archivedAt = self::stored($archivedAt); })
            ? null
            : MarkArchivedFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function archivedById(string $id): FindArchivedRequestFailure|RegistrationRequest
    {
        $entity = $this->doctrine->run('Reading a request', static fn (EntityManagerInterface $entityManager): ?RequestEntity => $entityManager->getRepository(RequestEntity::class)->findOneBy(['id' => $id, 'acceptedAt' => null]));

        return match (true) {
            $entity instanceof RunDoctrineWorkFailure => FindArchivedRequestFailure::DatabaseFailed,
            null === $entity?->archivedAt => FindArchivedRequestFailure::NotFound,
            default => self::toModel($entity),
        };
    }

    #[\NoDiscard]
    public function markRestored(string $id): ?MarkRestoredFailure
    {
        return $this->change('Restoring a request', $id, static function (RequestEntity $entity): void { $entity->archivedAt = null; })
            ? null
            : MarkRestoredFailure::DatabaseFailed;
    }

    /**
     * @param string                        $action what the change does, for the log, such as "Archiving a request"
     * @param \Closure(RequestEntity): void $change
     *
     * @return bool false if the change failed, which is logged
     */
    private function change(string $action, string $id, \Closure $change): bool
    {
        $changed = $this->doctrine->run($action, static function (EntityManagerInterface $entityManager) use ($id, $change): null {
            $entity = $entityManager->find(RequestEntity::class, $id);
            if (null !== $entity) {
                $change($entity);
                $entityManager->flush();
            }

            return null;
        });

        return !$changed instanceof RunDoctrineWorkFailure;
    }

    private static function stored(\DateTimeImmutable $time): \DateTimeImmutable
    {
        return $time->setTimezone(new \DateTimeZone('UTC'));
    }

    private static function toModel(RequestEntity $entity): RegistrationRequest
    {
        $utc = new \DateTimeZone('UTC');

        try {
            return new RegistrationRequest(
                $entity->id,
                $entity->email,
                $entity->firstName,
                $entity->lastName,
                new \DateTimeImmutable($entity->birthday->format('Y-m-d'), $utc),
                new \DateTimeImmutable($entity->createdAt->format('Y-m-d H:i:s'), $utc),
                null === $entity->archivedAt ? null : new \DateTimeImmutable($entity->archivedAt->format('Y-m-d H:i:s'), $utc),
            );
        } catch (\DateMalformedStringException $e) {
            throw new Unrecoverable('a date formatted by DateTimeInterface::format() parses again', $e);
        }
    }
}
